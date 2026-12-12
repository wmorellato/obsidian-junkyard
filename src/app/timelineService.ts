import { parseHm, weekdayOf } from "../domain/dates";
import { planTimeline, type FixedBlock, type TimelineInput } from "../domain/schedule";
import { byLaneOrder, type Interval, type IsoDate, type Task, type TaskId } from "../domain/task";
import type { JunkyardSettings } from "../settings/settings";
import type { HistoryRecorder } from "./history";
import type { TaskRepository } from "./ports";

export interface DayFrame {
  working: Interval | null;
  locks: (Interval & { name: string })[];
  routines: (Interval & { name: string; tag: string })[];
}

/** Places a Lane's Tasks on its date's Timeline. */
export class TimelineService {
  constructor(
    private readonly repo: TaskRepository,
    private readonly history: HistoryRecorder,
    private readonly settings: () => JunkyardSettings,
  ) {}

  /** Working Hours, Locks and Routines that apply to `date`. */
  frame(date: IsoDate): DayFrame {
    const s = this.settings();
    const wd = weekdayOf(date);
    const hours = s.workingHours[wd];
    const span = (b: { start: string; end: string }) => ({ start: parseHm(b.start), end: parseHm(b.end) });
    return {
      working: hours ? span(hours) : null,
      locks: s.locks.filter((l) => l.weekdays.includes(wd)).map((l) => ({ ...span(l), name: l.name })),
      routines: s.routines.filter((r) => r.weekdays.includes(wd)).map((r) => ({ ...span(r), name: r.name, tag: r.tag })),
    };
  }

  /** Every Task that belongs to the date's Lane, completed ones included. */
  dayTasks(date: IsoDate): Task[] {
    return this.repo
      .all()
      .filter((t) => t.lane === date && (t.status === "lane" || t.status === "warehouse"))
      .sort(byLaneOrder);
  }

  async send(date: IsoDate): Promise<{ placed: number; unscheduled: TaskId[] }> {
    const s = this.settings();
    const frame = this.frame(date);
    const all = this.dayTasks(date);
    const fixed: FixedBlock[] = all
      .filter((t) => t.scheduled && (t.scheduled.fixed || t.status === "warehouse"))
      .map((t) => ({ taskId: t.id, interval: { start: t.scheduled!.start, end: t.scheduled!.end } }));
    const fixedIds = new Set(fixed.map((f) => f.taskId));
    const open = all.filter((t) => t.status === "lane" && !fixedIds.has(t.id));

    if (!frame.working) {
      for (const t of open) await this.clear(t);
      return { placed: 0, unscheduled: open.map((t) => t.id) };
    }

    const input: TimelineInput = {
      working: frame.working,
      locks: frame.locks,
      routines: frame.routines.map((r) => ({ interval: r, tag: r.tag })),
      fixed,
      tasks: open,
      defaultDuration: s.defaultDuration,
      breakMinutes: s.breakMinutes,
    };
    const plan = planTimeline(input);

    for (const p of plan.placements) {
      const t = this.repo.get(p.taskId)!;
      if (t.scheduled?.start === p.start && t.scheduled.end === p.end && !t.scheduled.fixed) continue;
      await this.repo.update(p.taskId, { scheduled: { start: p.start, end: p.end, fixed: false } });
      this.history.record(p.taskId, "scheduled", { date, start: p.start, end: p.end });
    }
    for (const id of plan.unscheduled) await this.clear(this.repo.get(id)!);
    return { placed: plan.placements.length, unscheduled: plan.unscheduled };
  }

  /** Places a block by hand; it stays put when the Lane is sent again. */
  async place(id: TaskId, date: IsoDate, slot: Interval): Promise<void> {
    await this.repo.update(id, { scheduled: { ...slot, fixed: true } });
    this.history.record(id, "scheduled", { date, start: slot.start, end: slot.end, manual: true });
  }

  async unschedule(id: TaskId): Promise<void> {
    await this.clear(this.repo.get(id)!);
  }

  private async clear(t: Task) {
    if (!t.scheduled) return;
    await this.repo.update(t.id, { scheduled: undefined });
    this.history.record(t.id, "unscheduled", { date: t.lane });
  }
}
