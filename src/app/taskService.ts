import { byLaneOrder, type IsoDate, type Task, type TaskId } from "../domain/task";
import type { HistoryRecorder } from "./history";
import type { Clock, NewTask, TaskPatch, TaskRepository } from "./ports";

/** Lifecycle of single Tasks: creation, editing, moving between Junkyard, Lanes, Warehouse and Scrapheap. */
export class TaskService {
  constructor(
    private readonly repo: TaskRepository,
    private readonly history: HistoryRecorder,
    private readonly clock: Clock,
  ) {}

  async create(input: NewTask): Promise<Task> {
    const task = await this.repo.create(input, this.clock.now().toISOString());
    this.history.record(task.id, "created", { tags: task.tags });
    return task;
  }

  async edit(id: TaskId, patch: Pick<TaskPatch, "title" | "tags" | "deadline" | "priority" | "duration" | "description" | "issue" | "agentic">) {
    const before = this.must(id);
    const task = await this.repo.update(id, patch);
    const fields = (Object.keys(patch) as (keyof typeof patch)[]).filter(
      (k) => JSON.stringify(before[k]) !== JSON.stringify(task[k]),
    );
    if (fields.length) this.history.record(id, "edited", { fields });
    return task;
  }

  async complete(id: TaskId): Promise<Task> {
    const before = this.must(id);
    const completed = this.clock.now().toISOString();
    // Lane and scheduled slot are kept so the day's record (and greyed Timeline block) stays intact.
    const task = await this.repo.update(id, { status: "warehouse", completed, pinned: false });
    this.history.record(id, "completed", {
      from: before.status,
      lane: before.lane,
      scheduled: before.scheduled
        ? {
            start: before.scheduled.start,
            end: before.scheduled.end,
            ...(before.scheduled.parts && { parts: before.scheduled.parts.map((p) => [p.start, p.end]) }),
          }
        : undefined,
    });
    return task;
  }

  /** Brings a completed Task back: to its Lane if that date hasn't passed, otherwise to the Junkyard. */
  async reopen(id: TaskId, today: IsoDate): Promise<Task> {
    const before = this.must(id);
    const backToLane = before.lane !== undefined && before.lane >= today;
    const task = await this.repo.update(
      id,
      backToLane
        ? { status: "lane", completed: undefined }
        : { status: "junkyard", completed: undefined, lane: undefined, order: undefined, scheduled: undefined },
    );
    this.history.record(id, "reopened", { to: backToLane ? before.lane : "junkyard" });
    return task;
  }

  async scrap(id: TaskId): Promise<Task> {
    const before = this.must(id);
    const task = await this.repo.update(id, {
      status: "scrapheap",
      lane: undefined,
      order: undefined,
      pinned: false,
      scheduled: undefined,
    });
    this.history.record(id, "scrapped", { from: before.status === "lane" ? before.lane : before.status });
    return task;
  }

  async restore(id: TaskId): Promise<Task> {
    const task = await this.repo.update(id, { status: "junkyard", completed: undefined });
    this.history.record(id, "restored");
    return task;
  }

  /** Moves a Task into a Lane by hand, at `index` (default: end). Hand-placed Tasks are Pinned. */
  async moveToLane(id: TaskId, date: IsoDate, index?: number): Promise<void> {
    const before = this.must(id);
    const sameLane = before.status === "lane" && before.lane === date;
    const others = this.laneTasks(date).filter((t) => t.id !== id);
    const at = Math.max(0, Math.min(index ?? others.length, others.length));
    const ordered = [...others.slice(0, at), before, ...others.slice(at)];

    await this.repo.update(id, {
      status: "lane",
      lane: date,
      pinned: true,
      ...(sameLane ? {} : { scheduled: undefined }),
    });
    await this.writeOrder(ordered);

    if (!sameLane) this.history.record(id, "moved", { from: before.status === "lane" ? before.lane : "junkyard", to: date });
    if (!before.pinned) this.history.record(id, "pinned");
  }

  async returnToJunkyard(id: TaskId, reason: "manual" | "pull" | "rollover" = "manual"): Promise<void> {
    const before = this.must(id);
    await this.repo.update(id, { status: "junkyard", lane: undefined, order: undefined, pinned: false, scheduled: undefined });
    this.history.record(id, reason === "rollover" ? "rolled-over" : "returned", { from: before.lane, reason });
  }

  async setPinned(id: TaskId, pinned: boolean): Promise<void> {
    const before = this.must(id);
    if (before.pinned === pinned) return;
    await this.repo.update(id, { pinned });
    this.history.record(id, pinned ? "pinned" : "unpinned");
  }

  laneTasks(date: IsoDate): Task[] {
    return this.repo
      .all()
      .filter((t) => t.status === "lane" && t.lane === date)
      .sort(byLaneOrder);
  }

  private async writeOrder(ordered: Task[]) {
    for (const [i, t] of ordered.entries()) if (this.repo.get(t.id)?.order !== i) await this.repo.update(t.id, { order: i });
  }

  private must(id: TaskId): Task {
    const t = this.repo.get(id);
    if (!t) throw new Error(`Unknown task ${id}`);
    return t;
  }
}
