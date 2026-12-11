import type { TaskId } from "../domain/task";
import type { Clock, HistoryKind, HistoryLog, TaskRepository } from "./ports";

/** Stamps History events with the current time. */
export class HistoryRecorder {
  constructor(
    private readonly log: HistoryLog,
    private readonly clock: Clock,
  ) {}

  record(taskId: TaskId, kind: HistoryKind, data?: Record<string, unknown>): void {
    this.log.record({ at: this.clock.now().toISOString(), taskId, kind, ...(data ? { data } : {}) });
  }

  /** Records edits made to Task notes outside Junkyard as `edited` events with the changed fields. */
  watchExternalEdits(repo: TaskRepository): () => void {
    return repo.onChange((change) => {
      if (change.source !== "external") return;
      if (change.kind === "created") this.record(change.task.id, "created", { external: true });
      if (change.kind === "updated") {
        const fields = (Object.keys(change.task) as (keyof typeof change.task)[]).filter(
          (k) => JSON.stringify(change.task[k]) !== JSON.stringify(change.before[k]),
        );
        if (fields.length > 0) this.record(change.task.id, "edited", { fields, external: true });
      }
    });
  }
}
