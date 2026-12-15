import { formatRanges, parseRanges } from "../domain/dates";
import { PRIORITIES, slotFromParts, slotParts, type Priority, type Task, type TaskStatus } from "../domain/task";

/** Converts between a Task and the frontmatter of its note. Pure, so it is unit-tested. */

const STATUSES: readonly TaskStatus[] = ["junkyard", "lane", "warehouse", "scrapheap"];

export type Frontmatter = Record<string, unknown>;

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const dateStr = (v: unknown): string | undefined => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = str(v);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined;
};
const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

export function parseTags(v: unknown): string[] {
  const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,\s]+/) : [];
  return [...new Set(raw.map((t) => String(t).trim().replace(/^#/, "").toLowerCase()).filter(Boolean))];
}

/** Returns undefined when the note is not a Junkyard Task (no `junkyard-id`). */
export function taskFromNote(fm: Frontmatter | undefined, title: string, body: string, path: string): Task | undefined {
  const id = str(fm?.["junkyard-id"]);
  if (!fm || !id) return undefined;

  const p = num(fm.priority);
  const status = STATUSES.includes(fm.status as TaskStatus) ? (fm.status as TaskStatus) : "junkyard";
  // One range, or several separated by commas when the Task is split around Locks.
  const ranges = str(fm.scheduled) ? parseRanges(str(fm.scheduled)!) : undefined;

  const task: Task = {
    id,
    title,
    tags: parseTags(fm.tags),
    priority: PRIORITIES.includes(p as Priority) ? (p as Priority) : 3,
    created: str(fm.created) ?? new Date(0).toISOString(),
    status,
    pinned: fm.pinned === true,
    description: body.trim(),
    path,
  };
  const deadline = dateStr(fm.deadline);
  if (deadline) task.deadline = deadline;
  const duration = num(fm.duration);
  if (duration && duration > 0) task.duration = duration;
  const lane = dateStr(fm.lane);
  if (lane) task.lane = lane;
  const order = num(fm.order);
  if (order !== undefined) task.order = order;
  if (ranges) task.scheduled = slotFromParts(ranges, fm["scheduled-fixed"] === true);
  const completed = str(fm.completed);
  if (completed) task.completed = completed;
  const issue = str(fm.issue);
  if (issue) task.issue = issue;
  if (fm.agentic === true) task.agentic = true;
  return task;
}

/** Writes Task fields into an existing frontmatter object (as given by `processFrontMatter`). */
export function writeTaskFrontmatter(fm: Frontmatter, task: Task): void {
  const set = (key: string, value: unknown) => {
    if (value === undefined || value === null || value === "") delete fm[key];
    else fm[key] = value;
  };
  set("junkyard-id", task.id);
  set("tags", task.tags);
  set("priority", task.priority);
  set("deadline", task.deadline);
  set("duration", task.duration);
  set("created", task.created);
  set("status", task.status);
  set("lane", task.lane);
  set("order", task.order);
  set("pinned", task.pinned || undefined);
  set("scheduled", task.scheduled ? formatRanges(slotParts(task.scheduled)) : undefined);
  set("scheduled-fixed", task.scheduled?.fixed || undefined);
  set("completed", task.completed);
  set("issue", task.issue);
  set("agentic", task.agentic || undefined);
}

/** Characters Obsidian does not allow in file names, plus link syntax. */
export function safeFileName(title: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 120) || "Untitled task";
}

export function newTaskId(now: Date, random: () => number = Math.random): string {
  return `jy-${now.getTime().toString(36)}${Math.floor(random() * 36 ** 4).toString(36).padStart(4, "0")}`;
}
