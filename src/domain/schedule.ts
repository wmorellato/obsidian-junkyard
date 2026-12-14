import { durationOf, hasTag, type Interval, type Minutes, type Task, type TaskId } from "./task";

export interface RoutineBlock {
  interval: Interval;
  tag: string;
}

export interface FixedBlock {
  taskId: TaskId;
  interval: Interval;
}

export interface TimelineInput {
  working: Interval;
  locks: readonly Interval[];
  routines: readonly RoutineBlock[];
  /** Blocks that must not move: hand-placed and completed Tasks. */
  fixed: readonly FixedBlock[];
  /** Tasks to place, in Lane order. */
  tasks: readonly Task[];
  /** Agentic Tasks: they overlap other work, so each starts at the first unlocked minute. */
  agentic?: readonly Task[];
  defaultDuration: number;
  breakMinutes: number;
}

export interface Placement extends Interval {
  taskId: TaskId;
}

export interface TimelinePlan {
  placements: Placement[];
  unscheduled: TaskId[];
}

interface Segment {
  start: Minutes;
  end: Minutes;
  /** Routine Tag reserving this segment, or null for general time. */
  tag: string | null;
  /** A Task block ends right where this segment starts, so the first Task needs a Break. */
  afterTask: boolean;
  /** A Task block starts right where this segment ends, so the last Task must leave room for a Break. */
  beforeTask: boolean;
  cursor: Minutes;
  count: number;
}

const clip = (i: Interval, bounds: Interval): Interval | null => {
  const start = Math.max(i.start, bounds.start);
  const end = Math.min(i.end, bounds.end);
  return start < end ? { start, end } : null;
};

/**
 * Distributes Tasks over one day's free time.
 * Free time is Working Hours minus Locks and fixed blocks, split at Routine boundaries.
 * Each Task takes the earliest segment with room: Routine Tasks try their Routine first, then general time.
 * A Break separates consecutive Tasks, but never comes before a Lock, a Routine boundary or the end of the day.
 */
export function planTimeline(input: TimelineInput): TimelinePlan {
  const segments = buildSegments(input);
  const placements: Placement[] = [];
  const unscheduled: TaskId[] = [];

  for (const task of input.tasks) {
    const duration = durationOf(task, input.defaultDuration);
    const routineSegs = segments.filter((s) => s.tag !== null && hasTag(task, s.tag));
    const generalSegs = segments.filter((s) => s.tag === null);
    const placed = [...routineSegs, ...generalSegs].some((seg) => {
      const needsLeadingBreak = seg.count > 0 || seg.afterTask;
      const start = seg.cursor + (needsLeadingBreak ? input.breakMinutes : 0);
      const end = start + duration;
      const limit = seg.end - (seg.beforeTask ? input.breakMinutes : 0);
      if (end > limit) return false;
      placements.push({ taskId: task.id, start, end });
      seg.cursor = end;
      seg.count += 1;
      return true;
    });
    if (!placed) unscheduled.push(task.id);
  }

  const agenticStart = firstUnlockedMinute(input.working, input.locks);
  for (const task of input.agentic ?? []) {
    if (agenticStart === null) {
      unscheduled.push(task.id);
      continue;
    }
    const end = Math.min(agenticStart + durationOf(task, input.defaultDuration), input.working.end);
    placements.push({ taskId: task.id, start: agenticStart, end });
  }

  placements.sort((a, b) => a.start - b.start);
  return { placements, unscheduled };
}

/** Earliest minute within Working Hours not covered by a Lock, or null when Locks cover the whole day. */
function firstUnlockedMinute(working: Interval, locks: readonly Interval[]): Minutes | null {
  let t = working.start;
  for (const l of [...locks].sort((a, b) => a.start - b.start)) {
    if (l.start <= t && l.end > t) t = l.end;
  }
  return t < working.end ? t : null;
}

function buildSegments(input: TimelineInput): Segment[] {
  const { working } = input;
  type Blocker = Interval & { isTask: boolean };
  const blockers: Blocker[] = [
    ...input.locks.map((i) => ({ i, isTask: false })),
    ...input.fixed.map((f) => ({ i: f.interval, isTask: true })),
  ]
    .map(({ i, isTask }) => {
      const c = clip(i, working);
      return c ? { ...c, isTask } : null;
    })
    .filter((b): b is Blocker => b !== null)
    .sort((a, b) => a.start - b.start);

  // Free intervals between blockers, remembering what borders them.
  const free: { start: Minutes; end: Minutes; afterTask: boolean; beforeTask: boolean }[] = [];
  let cursor = working.start;
  let prevIsTask = false;
  for (const b of blockers) {
    if (b.start > cursor) free.push({ start: cursor, end: b.start, afterTask: prevIsTask, beforeTask: b.isTask });
    if (b.end >= cursor) {
      cursor = b.end;
      prevIsTask = b.isTask;
    }
  }
  if (cursor < working.end) free.push({ start: cursor, end: working.end, afterTask: prevIsTask, beforeTask: false });

  // Split each free interval at Routine boundaries.
  const routines = input.routines
    .map((r) => {
      const c = clip(r.interval, working);
      return c ? { ...c, tag: r.tag } : null;
    })
    .filter((r): r is Interval & { tag: string } => r !== null);

  const segments: Segment[] = [];
  for (const f of free) {
    const cuts = new Set<number>([f.start, f.end]);
    for (const r of routines) {
      if (r.start > f.start && r.start < f.end) cuts.add(r.start);
      if (r.end > f.start && r.end < f.end) cuts.add(r.end);
    }
    const points = [...cuts].sort((a, b) => a - b);
    for (let k = 0; k < points.length - 1; k++) {
      const start = points[k]!;
      const end = points[k + 1]!;
      const routine = routines.find((r) => r.start <= start && r.end >= end);
      segments.push({
        start,
        end,
        tag: routine?.tag ?? null,
        afterTask: start === f.start && f.afterTask,
        beforeTask: end === f.end && f.beforeTask,
        cursor: start,
        count: 0,
      });
    }
  }
  return segments;
}
