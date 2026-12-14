import { moment as obsidianMoment } from "obsidian";
import { fromIsoDate } from "../domain/dates";
import type { LaneBudget, LaneLoad } from "../domain/capacity";
import type { IsoDate, Task } from "../domain/task";

// Obsidian re-exports moment with namespace typings; it is callable at runtime.
const moment = obsidianMoment as unknown as (d: Date) => { format(f: string): string };

export function formatDate(date: IsoDate | string, format: string): string {
  return moment(date.length === 10 ? fromIsoDate(date) : new Date(date)).format(format);
}

export type DeadlineState = "overdue" | "today" | "soon" | "later";

/** Human deadline, e.g. "Due tomorrow", plus how urgent it is. */
export function describeDeadline(deadline: IsoDate, today: IsoDate): { label: string; state: DeadlineState } {
  const days = Math.round((fromIsoDate(deadline).getTime() - fromIsoDate(today).getTime()) / 86_400_000);
  if (days < 0) return { label: `Overdue ${-days}d`, state: "overdue" };
  if (days === 0) return { label: "Due today", state: "today" };
  if (days === 1) return { label: "Due tomorrow", state: "soon" };
  if (days <= 7) return { label: `Due in ${days}d`, state: "soon" };
  return { label: `Due ${moment(fromIsoDate(deadline)).format("D MMM")}`, state: "later" };
}

export const priorityLabel = (p: Task["priority"]) => `P${p}`;

export function allTags(tasks: readonly Task[]): string[] {
  return [...new Set(tasks.flatMap((t) => t.tags))].sort();
}

/** One wording for "Send to Timeline" results everywhere. */
export function sentMessage(placed: number, unscheduled: number): string {
  return unscheduled
    ? `Placed ${placed} on the Timeline; ${unscheduled} didn't fit and stay Unscheduled.`
    : `Placed ${placed} on the Timeline.`;
}

/** Compact duration: `45m`, `2h`, `4h20`. */
export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (!h) return `${rest}m`;
  return rest ? `${h}h${String(rest).padStart(2, "0")}` : `${h}h`;
}

/** A Lane's use of its budget: `4h20 / 7h`, or `3/5` on days counted in Tasks. */
export function usageLabel(load: LaneLoad, budget: LaneBudget): string {
  return budget.kind === "minutes" ? `${formatMinutes(load.minutes)} / ${formatMinutes(budget.capacity)}` : `${load.count}/${budget.max}`;
}

/** Longer wording of the same, for tooltips and screen readers. */
export function usageDescription(load: LaneLoad, budget: LaneBudget): string {
  return budget.kind === "minutes"
    ? `${formatMinutes(load.minutes)} planned of ${formatMinutes(budget.capacity)} available, Breaks included`
    : `${load.count} of ${budget.max} tasks`;
}

/** Readable names for the default palette, so screen readers don't read hex codes. */
const COLOR_NAMES: Record<string, string> = {
  "#e07a5f": "Terracotta", "#f2cc8f": "Sand", "#81b29a": "Sage", "#3d85c6": "Blue",
  "#9b72cf": "Violet", "#e8a0bf": "Pink", "#6c8ea0": "Slate", "#c9b458": "Olive",
};
export const colorName = (hex: string) => COLOR_NAMES[hex.toLowerCase()] ?? `Custom ${hex}`;
