import type { Task, TaskId } from "../domain/task";
import type { HistoryEvent, HistoryLog, NewTask, TaskChange, TaskPatch, TaskRepository } from "./ports";

/** In-memory TaskRepository, used by tests. */
export class MemoryTaskRepository implements TaskRepository {
  private tasks = new Map<TaskId, Task>();
  private listeners = new Set<(c: TaskChange) => void>();
  private seq = 0;

  constructor(initial: Task[] = []) {
    for (const t of initial) this.tasks.set(t.id, { ...t });
  }

  all(): Task[] {
    return [...this.tasks.values()].map((t) => ({ ...t }));
  }

  get(id: TaskId): Task | undefined {
    const t = this.tasks.get(id);
    return t && { ...t };
  }

  async create(input: NewTask, created: string): Promise<Task> {
    this.seq += 1;
    const task: Task = { ...input, id: `mem-${this.seq}`, created, status: "junkyard", pinned: false };
    this.tasks.set(task.id, task);
    this.emit({ kind: "created", task: { ...task }, source: "plugin" });
    return { ...task };
  }

  async update(id: TaskId, patch: TaskPatch): Promise<Task> {
    const before = this.tasks.get(id);
    if (!before) throw new Error(`Unknown task ${id}`);
    const task: Task = { ...before, ...patch };
    for (const k of Object.keys(patch) as (keyof TaskPatch)[]) if (patch[k] === undefined) delete task[k];
    this.tasks.set(id, task);
    this.emit({ kind: "updated", task: { ...task }, before: { ...before }, source: "plugin" });
    return { ...task };
  }

  onChange(listener: (c: TaskChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Simulates an edit made outside the plugin. */
  externalEdit(id: TaskId, patch: TaskPatch): void {
    const before = this.tasks.get(id)!;
    const task = { ...before, ...patch };
    this.tasks.set(id, task);
    this.emit({ kind: "updated", task, before, source: "external" });
  }

  private emit(c: TaskChange) {
    for (const l of this.listeners) l(c);
  }
}

/** In-memory HistoryLog, used by tests. */
export class MemoryHistoryLog implements HistoryLog {
  events: HistoryEvent[] = [];
  record(e: HistoryEvent) {
    this.events.push(e);
  }
  list(filter: { taskId?: string; since?: string; until?: string } = {}) {
    return this.events.filter(
      (e) =>
        (!filter.taskId || e.taskId === filter.taskId) &&
        (!filter.since || e.at >= filter.since) &&
        (!filter.until || e.at <= filter.until),
    );
  }
}
