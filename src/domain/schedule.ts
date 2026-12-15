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
  /** Split a Task that fits no single gap into pieces around Locks (and other blocks). */
  split?: boolean;
}

/** Smallest piece a split Task is cut into, in minutes. */
export const MIN_SPLIT_PART = 15;

export interface Placement extends Interval {
  taskId: TaskId;
  /** Present when the Task was split: its pieces in time order. */
  parts?: Interval[];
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
      const start = seg.cursor + leadingBreak(seg, input.breakMinutes);
      const end = start + duration;
      if (end > limitOf(seg, input.breakMinutes)) return false;
      placements.push({ taskId: task.id, start, end });
      seg.cursor = end;
      seg.count += 1;
      return true;
    });
    if (placed) continue;
    const eligible = [...routineSegs, ...generalSegs].sort((a, b) => a.start - b.start);
    const parts = input.split ? placeSplit(eligible, duration, input.breakMinutes) : null;
    if (parts) placements.push({ taskId: task.id, start: parts[0]!.start, end: parts[parts.length - 1]!.end, parts });
    else unscheduled.push(task.id);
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

const leadingBreak = (seg: Segment, breakMinutes: number) => (seg.count > 0 || seg.afterTask ? breakMinutes : 0);
const limitOf = (seg: Segment, breakMinutes: number) => seg.end - (seg.beforeTask ? breakMinutes : 0);

/**
 * Fills the earliest free time across segments, in pieces of at least MIN_SPLIT_PART minutes.
 * Pieces that touch (across a Routine boundary) merge into one. Returns null, changing nothing,
 * when the whole duration can't be placed.
 */
function placeSplit(segments: Segment[], duration: Minutes, breakMinutes: number): Interval[] | null {
  const parts: Interval[] = [];
  const used: { seg: Segment; cursor: Minutes }[] = [];
  let remaining = duration;
  for (const seg of segments) {
    if (remaining <= 0) break;
    const last = parts[parts.length - 1];
    // Carrying on straight from the previous piece needs no Break.
    const continues = last !== undefined && last.end === seg.cursor;
    const start = seg.cursor + (continues ? 0 : leadingBreak(seg, breakMinutes));
    const room = limitOf(seg, breakMinutes) - start;
    let take = Math.min(room, remaining);
    // Don't leave a sliver behind for the next piece.
    if (remaining - take > 0 && remaining - take < MIN_SPLIT_PART) take = remaining - MIN_SPLIT_PART;
    if (take < Math.min(MIN_SPLIT_PART, remaining) && !continues) continue;
    if (take <= 0) continue;
    if (continues) last.end = start + take;
    else parts.push({ start, end: start + take });
    used.push({ seg, cursor: start + take });
    remaining -= take;
  }
  if (remaining > 0) return null;
  for (const u of used) {
    u.seg.cursor = u.cursor;
    u.seg.count += 1;
  }
  return parts;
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
