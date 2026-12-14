import { dayCapacity, fits, isFull, laneLoad, type LaneBudget, type LaneLoad, type Timing } from "../domain/capacity";
import { weekdayOf } from "../domain/dates";
import { planPull, planRoutineFill, tasksToRollOver } from "../domain/pull";
import { byLaneOrder, type IsoDate, type Task, type TaskId } from "../domain/task";
import { parseHm } from "../domain/dates";
import type { JunkyardSettings } from "../settings/settings";
import type { HistoryRecorder } from "./history";
import type { TaskRepository } from "./ports";
import type { TaskService } from "./taskService";
import { dayFrame } from "./timelineService";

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

  /** Capacity from Working Hours minus Locks; days without Working Hours use the Task limit instead. */
  laneBudget(date: IsoDate): LaneBudget {
    const s = this.settings();
    const { working, locks } = dayFrame(s, date);
    if (working) return { kind: "minutes", capacity: dayCapacity(working, locks) };
    return { kind: "count", max: s.laneMaxByWeekday[weekdayOf(date)] ?? s.laneMax };
  }

  timing(): Timing {
    const s = this.settings();
    return { defaultDuration: s.defaultDuration, breakMinutes: s.breakMinutes };
  }

  /** What the Lane's open Tasks use of its budget, against the budget itself. */
  laneUsage(date: IsoDate): { load: LaneLoad; budget: LaneBudget; full: boolean } {
    const lane = this.tasks.laneTasks(date);
    const budget = this.laneBudget(date);
    return { load: laneLoad(lane, this.timing()), budget, full: isFull(lane, budget, this.timing()) };
  }

  /** Whether the Task can join the Lane (a Task already in it always can). */
  canAccept(date: IsoDate, id: TaskId): boolean {
    const task = this.repo.get(id);
    if (!task) return false;
    const lane = this.tasks.laneTasks(date);
    return lane.some((t) => t.id === id) || fits(lane, task, this.laneBudget(date), this.timing());
  }

  async pull(date: IsoDate, tags: string[]): Promise<{ added: number; returned: number }> {
    const lane = this.tasks.laneTasks(date);
    const plan = planPull(lane, this.junkyard(), tags, this.laneBudget(date), this.timing());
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
        this.timing(),
        this.laneBudget(date),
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
