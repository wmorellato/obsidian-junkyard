import { weekdayOf } from "../domain/dates";
import { planPull, planRoutineFill, tasksToRollOver } from "../domain/pull";
import { byLaneOrder, type IsoDate, type Task } from "../domain/task";
import { parseHm } from "../domain/dates";
import type { JunkyardSettings } from "../settings/settings";
import type { HistoryRecorder } from "./history";
import type { TaskRepository } from "./ports";
import type { TaskService } from "./taskService";

/** Remembers which dates already had their Routines filled automatically. */
export interface RoutineFillLedger {
  wasFilled(date: IsoDate): boolean;
  markFilled(date: IsoDate): Promise<void>;
}

/** Moves Tasks between the Junkyard and Lanes in bulk: Pull, Routine fill and rollover. */
export class PlanningService {
  constructor(
    private readonly repo: TaskRepository,
    private readonly tasks: TaskService,
    private readonly history: HistoryRecorder,
    private readonly settings: () => JunkyardSettings,
    private readonly ledger: RoutineFillLedger,
  ) {}

  laneMax(date: IsoDate): number {
    const s = this.settings();
    return s.laneMaxByWeekday[weekdayOf(date)] ?? s.laneMax;
  }

  async pull(date: IsoDate, tags: string[]): Promise<{ added: number; returned: number }> {
    const lane = this.tasks.laneTasks(date);
    const plan = planPull(lane, this.junkyard(), tags, this.laneMax(date));
    for (const t of plan.returned) await this.tasks.returnToJunkyard(t.id, "pull");
    await this.addToLane(date, plan.added, { tags });
    return { added: plan.added.length, returned: plan.returned.length };
  }

  /** Fills the Routines of `date` from the Junkyard. */
  async fillRoutines(date: IsoDate): Promise<number> {
    const s = this.settings();
    const weekday = weekdayOf(date);
    let added = 0;
    for (const r of s.routines.filter((r) => r.weekdays.includes(weekday))) {
      const minutes = parseHm(r.end) - parseHm(r.start);
      const lane = this.tasks.laneTasks(date);
      const picks = planRoutineFill(
        lane,
        this.junkyard(),
        { tag: r.tag, minutes },
        { defaultDuration: s.defaultDuration, breakMinutes: s.breakMinutes },
        this.laneMax(date),
      );
      await this.addToLane(date, picks, { routine: r.name });
      added += picks.length;
    }
    return added;
  }

  /** Fills Routines once per date, for today and later dates only. */
  async autoFillRoutines(dates: IsoDate[], today: IsoDate): Promise<void> {
    for (const d of dates) {
      if (d < today || this.ledger.wasFilled(d)) continue;
      await this.fillRoutines(d);
      await this.ledger.markFilled(d);
    }
  }

  /** Sends open Tasks from past Lanes back to the Junkyard. */
  async rollOver(today: IsoDate): Promise<number> {
    const stale = tasksToRollOver(this.repo.all(), today);
    for (const t of stale) await this.tasks.returnToJunkyard(t.id, "rollover");
    return stale.length;
  }

  private junkyard(): Task[] {
    return this.repo.all().filter((t) => t.status === "junkyard");
  }

  private async addToLane(date: IsoDate, picks: Task[], data: Record<string, unknown>) {
    let order = this.tasks.laneTasks(date).sort(byLaneOrder).length;
    for (const t of picks) {
      await this.repo.update(t.id, { status: "lane", lane: date, pinned: false, order: order++ });
      this.history.record(t.id, "pulled", { to: date, ...data });
    }
  }
}
