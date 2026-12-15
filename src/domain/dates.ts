import type { IsoDate, Minutes } from "./task";

/** 0 = Sunday … 6 = Saturday, as in `Date.getDay()`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

export function toIsoDate(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromIsoDate(date: IsoDate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

export function weekdayOf(date: IsoDate): Weekday {
  return fromIsoDate(date).getDay() as Weekday;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = fromIsoDate(date);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function startOfWeek(date: IsoDate, weekStart: Weekday): IsoDate {
  const diff = (weekdayOf(date) - weekStart + 7) % 7;
  return addDays(date, -diff);
}

export function weekDates(date: IsoDate, weekStart: Weekday): IsoDate[] {
  const first = startOfWeek(date, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** Parses `HH:MM` into minutes since midnight. */
export function parseHm(hm: string): Minutes {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!m) throw new Error(`Invalid time "${hm}", expected HH:MM`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Rounds up to the next multiple of `step` minutes. */
export function ceilTo(minutes: Minutes, step: number): Minutes {
  return Math.ceil(minutes / step) * step;
}

export function formatHm(minutes: Minutes): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Parses `HH:MM-HH:MM`. */
export function parseRange(range: string): { start: Minutes; end: Minutes } | undefined {
  const parts = range.split("-");
  if (parts.length !== 2) return undefined;
  try {
    return { start: parseHm(parts[0]!), end: parseHm(parts[1]!) };
  } catch {
    return undefined;
  }
}

export function formatRange(i: { start: Minutes; end: Minutes }): string {
  return `${formatHm(i.start)}-${formatHm(i.end)}`;
}

/** Parses one or more `HH:MM-HH:MM` ranges separated by commas. Undefined if any range is invalid. */
export function parseRanges(ranges: string): { start: Minutes; end: Minutes }[] | undefined {
  const out = ranges.split(",").map((r) => parseRange(r.trim()));
  return out.length && out.every((r) => r !== undefined) ? (out as { start: Minutes; end: Minutes }[]) : undefined;
}

export function formatRanges(ranges: readonly { start: Minutes; end: Minutes }[]): string {
  return ranges.map(formatRange).join(", ");
}
