import { durationOf, type Interval, type Minutes, type Task } from "./task";

/**
 * How much a Lane holds. On a day with Working Hours it is a time budget (its Capacity, in minutes);
 * on a day without, it falls back to a number of Tasks.
 */
export type LaneBudget = { kind: "minutes"; capacity: Minutes } | { kind: "count"; max: number };

export interface Timing {
  defaultDuration: number;
  breakMinutes: number;
}

/** Working Hours minus Locks, in minutes. Routines still count: they are time for Tasks. */
export function dayCapacity(working: Interval, locks: readonly Interval[]): Minutes {
  const clipped = locks
    .map((l) => ({ start: Math.max(l.start, working.start), end: Math.min(l.end, working.end) }))
    .filter((l) => l.start < l.end)
    .sort((a, b) => a.start - b.start);
  let locked = 0;
  let cursor = working.start;
  for (const l of clipped) {
    const start = Math.max(l.start, cursor);
    if (l.end > start) locked += l.end - start;
    cursor = Math.max(cursor, l.end);
  }
  return Math.max(0, working.end - working.start - locked);
}

/** Agentic Tasks run alongside other work, so they never use up a Lane. */
export const usesBudget = (t: Task) => !t.agentic;

export interface LaneLoad {
  count: number;
  /** Durations plus a Break between consecutive Tasks. */
  minutes: Minutes;
}

/** What the open, non-agentic Tasks among `tasks` take from a Lane. */
export function laneLoad(tasks: readonly Task[], timing: Timing): LaneLoad {
  const counted = tasks.filter(usesBudget);
  const work = counted.reduce((sum, t) => sum + durationOf(t, timing.defaultDuration), 0);
  return { count: counted.length, minutes: work + Math.max(0, counted.length - 1) * timing.breakMinutes };
}

function fitsLoad(load: LaneLoad, task: Task, budget: LaneBudget, timing: Timing): boolean {
  if (!usesBudget(task)) return true;
  if (budget.kind === "count") return load.count < budget.max;
  const need = durationOf(task, timing.defaultDuration) + (load.count > 0 ? timing.breakMinutes : 0);
  return load.minutes + need <= budget.capacity;
}

/** Whether `task` can join a Lane already holding `lane`. */
export function fits(lane: readonly Task[], task: Task, budget: LaneBudget, timing: Timing): boolean {
  return fitsLoad(laneLoad(lane.filter((t) => t.id !== task.id), timing), task, budget, timing);
}

/** Candidates that fit, taken in the given order; one that doesn't fit is skipped and the next one tried. */
export function fillLane(lane: readonly Task[], candidates: readonly Task[], budget: LaneBudget, timing: Timing): Task[] {
  const load = laneLoad(lane, timing);
  const added: Task[] = [];
  for (const t of candidates) {
    if (!fitsLoad(load, t, budget, timing)) continue;
    added.push(t);
    if (!usesBudget(t)) continue;
    load.minutes += durationOf(t, timing.defaultDuration) + (load.count > 0 ? timing.breakMinutes : 0);
    load.count += 1;
  }
  return added;
}

/** True when not even a default-length Task fits any more. */
export function isFull(lane: readonly Task[], budget: LaneBudget, timing: Timing): boolean {
  const load = laneLoad(lane, timing);
  if (budget.kind === "count") return load.count >= budget.max;
  return load.minutes + timing.defaultDuration + (load.count > 0 ? timing.breakMinutes : 0) > budget.capacity;
}
