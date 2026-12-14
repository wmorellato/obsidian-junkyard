import type { IsoDate, Priority, Task, TaskId } from "../domain/task";

export interface NewTask {
  title: string;
  tags: string[];
  deadline?: IsoDate;
  priority: Priority;
  duration?: number;
  description: string;
  issue?: string;
  agentic?: boolean;
}

export type TaskPatch = Partial<Omit<Task, "id" | "created" | "path">>;

/** Where Tasks live. The vault implementation stores one note per Task. */
export interface TaskRepository {
  all(): Task[];
  get(id: TaskId): Task | undefined;
  create(task: NewTask, created: string): Promise<Task>;
  update(id: TaskId, patch: TaskPatch): Promise<Task>;
  /** Called after any Task changes, including edits made outside the plugin. */
  onChange(listener: (change: TaskChange) => void): () => void;
}

/** `external` means the note was changed outside Junkyard, e.g. by hand in the editor. */
export type ChangeSource = "plugin" | "external";

export type TaskChange =
  | { kind: "created"; task: Task; source: ChangeSource }
  | { kind: "updated"; task: Task; before: Task; source: ChangeSource }
  | { kind: "removed"; id: TaskId; source: ChangeSource };

export type HistoryKind =
  | "created"
  | "edited"
  | "moved"
  | "pulled"
  | "returned"
  | "pinned"
  | "unpinned"
  | "scheduled"
  | "unscheduled"
  | "completed"
  | "reopened"
  | "scrapped"
  | "restored"
  | "rolled-over";

export interface HistoryEvent {
  at: string;
  taskId: TaskId;
  kind: HistoryKind;
  /** Free-form details, e.g. `{ from: "junkyard", to: "2026-01-12" }`. */
  data?: Record<string, unknown>;
}

export interface HistoryLog {
  record(event: HistoryEvent): void;
  list(filter?: { taskId?: TaskId; since?: string; until?: string }): HistoryEvent[];
}

/** Fields read from an issue tracker to start a Task from. */
export interface IssueFields {
  title: string;
  description: string;
  tags: string[];
  url: string;
}

export interface IssueSource {
  /** Throws an Error with a message fit to show the user. */
  fetch(link: string): Promise<IssueFields>;
}

export interface Clock {
  now(): Date;
}
