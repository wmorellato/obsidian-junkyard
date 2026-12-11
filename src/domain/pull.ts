import { byPullOrder, durationOf, hasAllTags, hasTag, type IsoDate, type Task } from "./task";

export interface PullPlan {
  /** Lane Tasks that stay: Pinned ones and those matching every Tag. */
  kept: Task[];
  /** Lane Tasks that go back to the Junkyard. */
  returned: Task[];
  /** Junkyard Tasks that join the Lane, in pull order. */
  added: Task[];
}

export function planPull(lane: readonly Task[], junkyard: readonly Task[], tags: readonly string[], max: number): PullPlan {
  const kept: Task[] = [];
  const returned: Task[] = [];
  for (const t of lane) (t.pinned || hasAllTags(t, tags) ? kept : returned).push(t);

  const room = Math.max(0, max - kept.length);
  const added = junkyard
    .filter((t) => t.status === "junkyard" && hasAllTags(t, tags))
    .sort(byPullOrder)
    .slice(0, room);

  return { kept, returned, added };
}

export interface RoutineSpan {
  tag: string;
  /** Length of the Routine block in minutes. */
  minutes: number;
}

export interface Timing {
  defaultDuration: number;
  breakMinutes: number;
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
  laneMax: number,
): Task[] {
  let used = 0;
  let count = 0;
  const fits = (t: Task) => {
    const need = durationOf(t, timing.defaultDuration) + (count > 0 ? timing.breakMinutes : 0);
    if (used + need > routine.minutes) return false;
    used += need;
    count += 1;
    return true;
  };

  for (const t of lane) if (hasTag(t, routine.tag)) fits(t);

  let room = laneMax - lane.length;
  const added: Task[] = [];
  for (const t of junkyard.filter((c) => c.status === "junkyard" && hasTag(c, routine.tag)).sort(byPullOrder)) {
    if (room <= 0) break;
    if (!fits(t)) continue;
    added.push(t);
    room -= 1;
  }
  return added;
}

/** Open Tasks still sitting in a Lane whose date is before `today`. */
export function tasksToRollOver(tasks: readonly Task[], today: IsoDate): Task[] {
  return tasks.filter((t) => t.status === "lane" && t.lane !== undefined && t.lane < today);
}
