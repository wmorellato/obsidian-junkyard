import { fillLane, fits as fitsBudget, usesBudget, type LaneBudget, type Timing } from "./capacity";
import { byPullOrder, durationOf, hasAllTags, hasTag, type IsoDate, type Task } from "./task";

export type { Timing } from "./capacity";

export interface PullPlan {
  /** Lane Tasks that stay: Pinned ones and those matching every Tag. */
  kept: Task[];
  /** Lane Tasks that go back to the Junkyard. */
  returned: Task[];
  /** Junkyard Tasks that join the Lane, in pull order. */
  added: Task[];
}

/** Junkyard Tasks join in pull order while they fit the Lane's budget; one that doesn't fit is skipped. */
export function planPull(
  lane: readonly Task[],
  junkyard: readonly Task[],
  tags: readonly string[],
  budget: LaneBudget,
  timing: Timing,
): PullPlan {
  const kept: Task[] = [];
  const returned: Task[] = [];
  for (const t of lane) (t.pinned || hasAllTags(t, tags) ? kept : returned).push(t);

  const candidates = junkyard.filter((t) => t.status === "junkyard" && hasAllTags(t, tags)).sort(byPullOrder);
  return { kept, returned, added: fillLane(kept, candidates, budget, timing) };
}

export interface RoutineSpan {
  tag: string;
  /** Length of the Routine block in minutes. */
  minutes: number;
}

/**
 * Junkyard Tasks to add to a Lane so its Routine block is filled.
 * Tasks already in the Lane with the Routine's Tag take their share of the block first.
 */
export function planRoutineFill(
  lane: readonly Task[],
  junkyard: readonly Task[],
  routine: RoutineSpan,
  timing: Timing,
  budget: LaneBudget,
): Task[] {
  let used = 0;
  let count = 0;
  // Agentic Tasks overlap other work, so they take no share of the block.
  const fits = (t: Task) => {
    if (!usesBudget(t)) return true;
    const need = durationOf(t, timing.defaultDuration) + (count > 0 ? timing.breakMinutes : 0);
    if (used + need > routine.minutes) return false;
    used += need;
    count += 1;
    return true;
  };

  for (const t of lane) if (hasTag(t, routine.tag)) fits(t);

  // A candidate must fit both the Routine block and the Lane's budget.
  const added: Task[] = [];
  for (const t of junkyard.filter((c) => c.status === "junkyard" && hasTag(c, routine.tag)).sort(byPullOrder)) {
    if (!fitsBudget([...lane, ...added], t, budget, timing)) continue;
    if (!fits(t)) continue;
    added.push(t);
  }
  return added;
}

/** Open Tasks still sitting in a Lane whose date is before `today`. */
export function tasksToRollOver(tasks: readonly Task[], today: IsoDate): Task[] {
  return tasks.filter((t) => t.status === "lane" && t.lane !== undefined && t.lane < today);
}
