import { ceilTo, parseHm, weekdayOf } from "../domain/dates";
import { planTimeline, type FixedBlock, type TimelineInput } from "../domain/schedule";
import { byLaneOrder, slotFromParts, slotParts, type Interval, type IsoDate, type Minutes, type Task, type TaskId } from "../domain/task";
import type { JunkyardSettings } from "../settings/settings";
import type { HistoryRecorder } from "./history";
import type { TaskRepository } from "./ports";

export interface DayFrame {
  working: Interval | null;
  locks: (Interval & { name: string })[];
  routines: (Interval & { name: string; tag: string })[];
}

/** Working Hours, Locks and Routines that apply to `date`. */
export function dayFrame(s: JunkyardSettings, date: IsoDate): DayFrame {
  const wd = weekdayOf(date);
  const hours = s.workingHours[wd];
  const span = (b: { start: string; end: string }) => ({ start: parseHm(b.start), end: parseHm(b.end) });
  return {
    working: hours ? span(hours) : null,
    locks: s.locks.filter((l) => l.weekdays.includes(wd)).map((l) => ({ ...span(l), name: l.name })),
    routines: s.routines.filter((r) => r.weekdays.includes(wd)).map((r) => ({ ...span(r), name: r.name, tag: r.tag })),
  };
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
    return dayFrame(this.settings(), date);
  }

  /** Every Task that belongs to the date's Lane, completed ones included. */
  dayTasks(date: IsoDate): Task[] {
    return this.repo
      .all()
      .filter((t) => t.lane === date && (t.status === "lane" || t.status === "warehouse"))
      .sort(byLaneOrder);
  }

  /**
   * Places the Lane's open Tasks on the Timeline.
   * With `from`, nothing new is placed before that minute: open blocks placed earlier move after it.
   */
  async send(date: IsoDate, opts: { from?: Minutes } = {}): Promise<{ placed: number; unscheduled: TaskId[] }> {
    const s = this.settings();
    const frame = this.frame(date);
    const all = this.dayTasks(date);
    const staying = all.filter((t) => t.scheduled && (t.scheduled.fixed || t.status === "warehouse"));
    const fixedIds = new Set(staying.map((t) => t.id));
    // Agentic blocks stay put too, but they overlap other work instead of blocking it.
    const fixed: FixedBlock[] = staying
      .filter((t) => !t.agentic)
      .flatMap((t) => slotParts(t.scheduled!).map((interval) => ({ taskId: t.id, interval })));
    const unplaced = all.filter((t) => t.status === "lane" && !fixedIds.has(t.id));
    const open = unplaced.filter((t) => !t.agentic);
    const agentic = unplaced.filter((t) => t.agentic);

    if (!frame.working) {
      for (const t of unplaced) await this.clear(t);
      return { placed: 0, unscheduled: unplaced.map((t) => t.id) };
    }

    const working =
      opts.from === undefined
        ? frame.working
        : { start: Math.min(Math.max(frame.working.start, opts.from), frame.working.end), end: frame.working.end };
    const input: TimelineInput = {
      working,
      locks: frame.locks,
      routines: frame.routines.map((r) => ({ interval: r, tag: r.tag })),
      fixed,
      tasks: open,
      agentic,
      defaultDuration: s.defaultDuration,
      breakMinutes: s.breakMinutes,
      split: s.splitAroundLocks,
    };
    const plan = planTimeline(input);

    for (const p of plan.placements) {
      const t = this.repo.get(p.taskId)!;
      const slot = slotFromParts(p.parts ?? [p], false);
      if (t.scheduled && !t.scheduled.fixed && sameParts(t.scheduled, slot)) continue;
      await this.repo.update(p.taskId, { scheduled: slot });
      this.history.record(p.taskId, "scheduled", {
        date,
        start: p.start,
        end: p.end,
        ...(p.parts && { parts: p.parts.map((x) => [x.start, x.end]) }),
        ...(opts.from !== undefined && { refresh: true }),
      });
    }
    for (const id of plan.unscheduled) await this.clear(this.repo.get(id)!);
    return { placed: plan.placements.length, unscheduled: plan.unscheduled };
  }

  /** Re-plans today from `now` (rounded up to 5 minutes), keeping hand-placed and done blocks. */
  refresh(date: IsoDate, now: Minutes): Promise<{ placed: number; unscheduled: TaskId[] }> {
    return this.send(date, { from: ceilTo(now, 5) });
  }

  /** Places a block by hand, in one piece or several; it stays put when the Lane is sent again. */
  async place(id: TaskId, date: IsoDate, slot: Interval | readonly Interval[]): Promise<void> {
    const pieces = "start" in slot ? [slot] : slot;
    const next = slotFromParts(pieces, true);
    await this.repo.update(id, { scheduled: next });
    this.history.record(id, "scheduled", {
      date,
      start: next.start,
      end: next.end,
      ...(next.parts && { parts: next.parts.map((x) => [x.start, x.end]) }),
      manual: true,
    });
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

function sameParts(a: Interval & { parts?: Interval[] }, b: Interval & { parts?: Interval[] }): boolean {
  const pa = slotParts(a);
  const pb = slotParts(b);
  return pa.length === pb.length && pa.every((p, i) => p.start === pb[i]!.start && p.end === pb[i]!.end);
}
