import { type App, type CachedMetadata, type EventRef, normalizePath, TFile } from "obsidian";
import type { NewTask, TaskChange, TaskPatch, TaskRepository } from "../app/ports";
import type { Task, TaskId } from "../domain/task";
import { newTaskId, safeFileName, taskFromNote, writeTaskFrontmatter } from "./frontmatter";

/**
 * Stores each Task as a markdown note: frontmatter holds the metadata, the body is the description,
 * the file name is the title. Keeps an in-memory copy and watches the vault for edits made by hand.
 */
export class VaultTaskRepository implements TaskRepository {
  private tasks = new Map<TaskId, Task>();
  private listeners = new Set<(c: TaskChange) => void>();
  private refs: EventRef[] = [];

  constructor(
    private readonly app: App,
    private readonly folder: () => string,
  ) {}

  /** Reads every Task note and starts watching the vault. */
  async load(): Promise<void> {
    this.tasks.clear();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!this.inFolder(file.path)) continue;
      const task = await this.read(file);
      if (task) this.tasks.set(task.id, task);
    }
    const { metadataCache, vault } = this.app;
    this.refs.push(
      metadataCache.on("changed", (file, data, cache) => void this.onNoteChanged(file, data, cache)),
      vault.on("rename", (file, oldPath) => {
        if (file instanceof TFile) void this.onRename(file, oldPath);
      }),
      vault.on("delete", (file) => this.onDelete(file.path)),
    );
  }

  unload(): void {
    for (const ref of this.refs) this.app.metadataCache.offref(ref);
    this.refs = [];
  }

  all(): Task[] {
    return [...this.tasks.values()].map(clone);
  }

  get(id: TaskId): Task | undefined {
    const t = this.tasks.get(id);
    return t && clone(t);
  }

  onChange(listener: (c: TaskChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async create(input: NewTask, created: string): Promise<Task> {
    const folder = normalizePath(this.folder());
    if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    const path = this.freePath(folder, safeFileName(input.title));
    const task: Task = {
      ...input,
      title: basename(path),
      id: newTaskId(new Date(created)),
      created,
      status: "junkyard",
      pinned: false,
      path,
    };
    this.tasks.set(task.id, task);
    const file = await this.app.vault.create(path, `${input.description.trim()}\n`);
    await this.app.fileManager.processFrontMatter(file, (fm) => writeTaskFrontmatter(fm, task));
    this.emit({ kind: "created", task: clone(task), source: "plugin" });
    return clone(task);
  }

  async update(id: TaskId, patch: TaskPatch): Promise<Task> {
    const before = this.tasks.get(id);
    if (!before?.path) throw new Error(`Unknown task ${id}`);
    const task: Task = { ...before, ...patch };
    for (const k of Object.keys(patch) as (keyof TaskPatch)[]) if (patch[k] === undefined) delete task[k];

    let file = this.file(before.path);
    if (patch.title !== undefined && patch.title !== before.title) {
      const folder = before.path.slice(0, before.path.lastIndexOf("/"));
      task.path = this.freePath(folder, safeFileName(patch.title));
      task.title = basename(task.path);
      this.tasks.set(id, task); // set before rename so the rename event is recognised as ours
      await this.app.fileManager.renameFile(file, task.path);
      file = this.file(task.path);
    }
    this.tasks.set(id, task);
    if (patch.description !== undefined && patch.description !== before.description) {
      await this.app.vault.process(file, (text) => replaceBody(text, patch.description!));
    }
    await this.app.fileManager.processFrontMatter(file, (fm) => writeTaskFrontmatter(fm, task));
    this.emit({ kind: "updated", task: clone(task), before: clone(before), source: "plugin" });
    return clone(task);
  }

  /** Opens the Task's note in a new tab. */
  async open(id: TaskId): Promise<void> {
    const path = this.tasks.get(id)?.path;
    if (path) await this.app.workspace.getLeaf("tab").openFile(this.file(path));
  }

  private async onNoteChanged(file: TFile, data: string, cache: CachedMetadata) {
    if (!this.inFolder(file.path)) return;
    const next = taskFromNote(cache.frontmatter, file.basename, stripFrontmatter(data), file.path);
    const prevId = [...this.tasks.values()].find((t) => t.path === file.path)?.id;
    if (!next) {
      if (prevId) this.remove(prevId);
      return;
    }
    const before = this.tasks.get(next.id);
    if (before && same(before, next)) return; // our own write echoing back
    this.tasks.set(next.id, next);
    this.emit(
      before
        ? { kind: "updated", task: clone(next), before: clone(before), source: "external" }
        : { kind: "created", task: clone(next), source: "external" },
    );
  }

  private async onRename(file: TFile, oldPath: string) {
    const task = [...this.tasks.values()].find((t) => t.path === oldPath || t.path === file.path);
    if (!task) {
      if (this.inFolder(file.path)) {
        const added = await this.read(file);
        if (added) {
          this.tasks.set(added.id, added);
          this.emit({ kind: "created", task: clone(added), source: "external" });
        }
      }
      return;
    }
    if (task.path === file.path) return; // renamed by us
    if (!this.inFolder(file.path)) return this.remove(task.id);
    const before = clone(task);
    task.path = file.path;
    task.title = file.basename;
    this.emit({ kind: "updated", task: clone(task), before, source: "external" });
  }

  private onDelete(path: string) {
    const task = [...this.tasks.values()].find((t) => t.path === path);
    if (task) this.remove(task.id);
  }

  private remove(id: TaskId) {
    this.tasks.delete(id);
    this.emit({ kind: "removed", id, source: "external" });
  }

  private async read(file: TFile): Promise<Task | undefined> {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (!fm?.["junkyard-id"]) return undefined;
    const text = await this.app.vault.cachedRead(file);
    return taskFromNote(fm, file.basename, stripFrontmatter(text), file.path);
  }

  private inFolder(path: string): boolean {
    const folder = normalizePath(this.folder());
    return path.startsWith(`${folder}/`) && path.endsWith(".md");
  }

  private file(path: string): TFile {
    const f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof TFile)) throw new Error(`Task note not found: ${path}`);
    return f;
  }

  private freePath(folder: string, name: string): string {
    let path = normalizePath(`${folder}/${name}.md`);
    for (let n = 2; this.app.vault.getAbstractFileByPath(path); n++) path = normalizePath(`${folder}/${name} (${n}).md`);
    return path;
  }

  private emit(c: TaskChange) {
    for (const l of this.listeners) l(c);
  }
}

const clone = (t: Task): Task => ({ ...t, tags: [...t.tags], ...(t.scheduled ? { scheduled: { ...t.scheduled, ...(t.scheduled.parts && { parts: t.scheduled.parts.map((p) => ({ ...p })) }) } } : {}) });
const basename = (path: string) => path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, "");
const same = (a: Task, b: Task) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
const sortKeys = (t: Task) => Object.fromEntries(Object.entries(t).sort(([a], [b]) => a.localeCompare(b)));

const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;
export const stripFrontmatter = (text: string) => text.replace(FRONTMATTER, "");
const replaceBody = (text: string, body: string) => {
  const fm = FRONTMATTER.exec(text)?.[0] ?? "";
  return `${fm}${body.trim()}\n`;
};
