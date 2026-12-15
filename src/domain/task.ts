/** Calendar date in `YYYY-MM-DD` form. Lexicographic order equals chronological order. */
export type IsoDate = string;
/** Minutes since local midnight. */
export type Minutes = number;
export type TaskId = string;
/** 1 is the highest priority, 4 the lowest. */
export type Priority = 1 | 2 | 3 | 4;
export const PRIORITIES: readonly Priority[] = [1, 2, 3, 4];

export type TaskStatus = "junkyard" | "lane" | "warehouse" | "scrapheap";

export interface Interval {
  start: Minutes;
  end: Minutes;
}

export interface ScheduledSlot extends Interval {
  /** True when the user placed the block by hand; re-sending the Lane keeps it where it is. */
  fixed: boolean;
  /**
   * Set when the Task is split around Locks: its pieces in time order (two or more).
   * `start` is then the first piece's start and `end` the last piece's end.
   */
  parts?: Interval[];
}

export interface Task {
  id: TaskId;
  title: string;
  tags: string[];
  deadline?: IsoDate;
  priority: Priority;
  /** Overrides the configured default Duration, in minutes. */
  duration?: number;
  /** ISO date-time. */
  created: string;
  status: TaskStatus;
  /** Date of the Lane holding the Task, when status is `lane` (kept on completion for the record). */
  lane?: IsoDate;
  /** Position inside its Lane; lower comes first. */
  order?: number;
  pinned: boolean;
  /** Runs on its own (e.g. by an agent) while you supervise: it overlaps other work and doesn't use up a Lane. */
  agentic?: boolean;
  scheduled?: ScheduledSlot;
  /** ISO date-time of completion. */
  completed?: string;
  description: string;
  /** Link to the GitHub issue the Task came from. */
  issue?: string;
  /** Vault path of the Task's note, when stored in a vault. */
  path?: string;
}

/** The pieces of time a slot occupies: its parts when split, otherwise the slot itself. */
export function slotParts(slot: Interval & { parts?: readonly Interval[] }): Interval[] {
  return slot.parts && slot.parts.length > 1 ? slot.parts.map((p) => ({ start: p.start, end: p.end })) : [{ start: slot.start, end: slot.end }];
}

/** Builds a slot from its pieces; one piece gives a plain slot without `parts`. */
export function slotFromParts(parts: readonly Interval[], fixed: boolean): ScheduledSlot {
  const sorted = [...parts].sort((a, b) => a.start - b.start);
  const span = { start: sorted[0]!.start, end: sorted[sorted.length - 1]!.end, fixed };
  return sorted.length > 1 ? { ...span, parts: sorted.map((p) => ({ start: p.start, end: p.end })) } : span;
}

export function normalizeTag(tag: string): string {
  return tag.trim().replace(/^#/, "").toLowerCase();
}

export function hasTag(task: Task, tag: string): boolean {
  const wanted = normalizeTag(tag);
  return task.tags.some((t) => normalizeTag(t) === wanted);
}

export function hasAllTags(task: Task, tags: readonly string[]): boolean {
  return tags.every((tag) => hasTag(task, tag));
}

export function isOpen(task: Task): boolean {
  return task.status === "junkyard" || task.status === "lane";
}

export function durationOf(task: Task, defaultDuration: number): number {
  return task.duration && task.duration > 0 ? task.duration : defaultDuration;
}

/** Deadline ascending (none last), then Priority, then creation date (oldest first). */
export function byPullOrder(a: Task, b: Task): number {
  if (a.deadline !== b.deadline) {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline < b.deadline ? -1 : 1;
  }
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.created < b.created ? -1 : a.created > b.created ? 1 : 0;
}

/** Lane display order: agentic Tasks last, then explicit order, then pull order. */
export function byLaneOrder(a: Task, b: Task): number {
  if (!!a.agentic !== !!b.agentic) return a.agentic ? 1 : -1;
  const ao = a.order ?? Number.MAX_SAFE_INTEGER;
  const bo = b.order ?? Number.MAX_SAFE_INTEGER;
  return ao !== bo ? ao - bo : byPullOrder(a, b);
}
