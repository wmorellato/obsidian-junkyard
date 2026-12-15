import { addDays, fromIsoDate, startOfWeek, toIsoDate, type Weekday } from "./dates";
import { hasAllTags, normalizeTag, slotParts, type IsoDate, type Task } from "./task";

/**
 * Task queries for Reports and ```junkyard``` note blocks.
 * Pure: runs over a list of Tasks, so the same query gives the same table everywhere.
 */

export type QueryStatus = "done" | "open" | "planned" | "scrapped" | "any";
export type QueryDate = "completed" | "created" | "deadline" | "lane";
export type GroupBy = "day" | "week" | "month" | "tag" | "none";
export type Column = "title" | "tags" | "priority" | "deadline" | "created" | "completed" | "lane" | "scheduled" | "duration";

export interface Query {
  status: QueryStatus;
  /** Which date the range applies to, and the date rows are sorted and grouped by. */
  date: QueryDate;
  /** `any`, a relative range (`last-month`, `this-week`, …) or `YYYY-MM-DD..YYYY-MM-DD`. */
  range: string;
  /** Tasks must carry all of these. */
  tags: string[];
  groupBy: GroupBy;
  columns: Column[];
  /** Problems found while parsing a hand-written block. */
  errors?: string[];
}

export const STATUSES: readonly QueryStatus[] = ["done", "open", "planned", "scrapped", "any"];
export const DATES: readonly QueryDate[] = ["completed", "created", "deadline", "lane"];
export const GROUPS: readonly GroupBy[] = ["day", "week", "month", "tag", "none"];
export const COLUMNS: readonly Column[] = ["title", "tags", "priority", "deadline", "created", "completed", "lane", "scheduled", "duration"];
export const RANGES = [
  "any", "today", "this-week", "last-week", "this-month", "last-month", "last-7-days", "last-30-days", "before-today",
] as const;

export const COLUMN_LABELS: Record<Column, string> = {
  title: "Task", tags: "Tags", priority: "Priority", deadline: "Deadline", created: "Created",
  completed: "Completed", lane: "Lane", scheduled: "Scheduled", duration: "Duration",
};

export const PRESETS = {
  "finished-last-month": { label: "Finished last month", status: "done", date: "completed", range: "last-month", groupBy: "day", columns: ["title", "tags", "completed", "scheduled"] },
  "finished-this-week": { label: "Finished this week", status: "done", date: "completed", range: "this-week", groupBy: "day", columns: ["title", "tags", "completed", "scheduled"] },
  "finished-today": { label: "Finished today", status: "done", date: "completed", range: "today", groupBy: "none", columns: ["title", "tags", "completed", "scheduled"] },
  "planned-this-week": { label: "Planned this week", status: "planned", date: "lane", range: "this-week", groupBy: "day", columns: ["title", "tags", "priority", "deadline", "scheduled"] },
  overdue: { label: "Overdue", status: "open", date: "deadline", range: "before-today", groupBy: "none", columns: ["title", "tags", "priority", "deadline", "lane"] },
  "created-last-7-days": { label: "Created in the last 7 days", status: "any", date: "created", range: "last-7-days", groupBy: "day", columns: ["title", "tags", "priority", "created"] },
} as const satisfies Record<string, Omit<Query, "tags" | "errors" | "columns"> & { label: string; columns: readonly Column[] }>;

export type PresetName = keyof typeof PRESETS;

export function presetQuery(name: PresetName): Query {
  const { label: _, columns, ...rest } = PRESETS[name];
  return { ...rest, tags: [], columns: [...columns] };
}

export interface DateRange {
  from: IsoDate;
  to: IsoDate;
}

/** Turns a range keyword into concrete dates (inclusive). `null` means no limit. */
export function resolveRange(range: string, today: IsoDate, weekStart: Weekday = 1): DateRange | null {
  const explicit = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/.exec(range);
  if (explicit) return { from: explicit[1]!, to: explicit[2]! };
  const d = fromIsoDate(today);
  const monthStart = (y: number, m: number) => toIsoDate(new Date(y, m, 1));
  const monthEnd = (y: number, m: number) => toIsoDate(new Date(y, m + 1, 0));
  switch (range) {
    case "today":
      return { from: today, to: today };
    case "this-week": {
      const from = startOfWeek(today, weekStart);
      return { from, to: addDays(from, 6) };
    }
    case "last-week": {
      const from = addDays(startOfWeek(today, weekStart), -7);
      return { from, to: addDays(from, 6) };
    }
    case "this-month":
      return { from: monthStart(d.getFullYear(), d.getMonth()), to: monthEnd(d.getFullYear(), d.getMonth()) };
    case "last-month":
      return { from: monthStart(d.getFullYear(), d.getMonth() - 1), to: monthEnd(d.getFullYear(), d.getMonth() - 1) };
    case "last-7-days":
      return { from: addDays(today, -6), to: today };
    case "last-30-days":
      return { from: addDays(today, -29), to: today };
    case "before-today":
      return { from: "0000-01-01", to: addDays(today, -1) };
    default:
      return null;
  }
}

/** The calendar date a Task has for the given field, in local time. */
export function dateOf(task: Task, field: QueryDate): IsoDate | undefined {
  switch (field) {
    case "completed":
      return task.completed ? toIsoDate(new Date(task.completed)) : undefined;
    case "created":
      return toIsoDate(new Date(task.created));
    case "deadline":
      return task.deadline;
    case "lane":
      return task.lane;
  }
}

function matchesStatus(task: Task, status: QueryStatus): boolean {
  switch (status) {
    case "done":
      return task.status === "warehouse";
    case "open":
      return task.status === "junkyard" || task.status === "lane";
    case "planned":
      return task.status === "lane";
    case "scrapped":
      return task.status === "scrapheap";
    case "any":
      return true;
  }
}

export interface QueryGroup {
  /** Date (`YYYY-MM-DD`, week start, or `YYYY-MM`), tag, or `""` when not grouped. */
  key: string;
  rows: Task[];
}

export interface QueryResult {
  query: Query;
  range: DateRange | null;
  groups: QueryGroup[];
  /** Distinct Tasks matched (a Task in several tag groups counts once). */
  total: number;
}

export function runQuery(tasks: readonly Task[], query: Query, today: IsoDate, weekStart: Weekday = 1): QueryResult {
  const range = resolveRange(query.range, today, weekStart);
  const matched = tasks
    .filter((t) => matchesStatus(t, query.status) && hasAllTags(t, query.tags))
    .filter((t) => {
      if (!range) return true;
      const d = dateOf(t, query.date);
      return d !== undefined && d >= range.from && d <= range.to;
    })
    .sort((a, b) => {
      const da = sortKey(a, query.date);
      const db = sortKey(b, query.date);
      return da < db ? -1 : da > db ? 1 : a.title.localeCompare(b.title);
    });

  const groups = new Map<string, Task[]>();
  const push = (key: string, t: Task) => groups.set(key, [...(groups.get(key) ?? []), t]);
  for (const t of matched) {
    const d = dateOf(t, query.date) ?? "";
    switch (query.groupBy) {
      case "day":
        push(d, t);
        break;
      case "week":
        push(d ? startOfWeek(d, weekStart) : "", t);
        break;
      case "month":
        push(d.slice(0, 7), t);
        break;
      case "tag":
        for (const tag of t.tags.length ? t.tags : [""]) push(tag, t);
        break;
      case "none":
        push("", t);
    }
  }
  const sorted = [...groups].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
  return { query, range, groups: sorted.map(([key, rows]) => ({ key, rows })), total: matched.length };
}

function sortKey(t: Task, field: QueryDate): string {
  if (field === "completed") return t.completed ?? "";
  if (field === "created") return t.created;
  return dateOf(t, field) ?? "9999";
}

// ---------- Text format of ```junkyard``` blocks ----------

const KEYS = ["preset", "status", "date", "range", "tags", "group", "columns"] as const;

/** Writes a query as the body of a ```junkyard``` block. */
export function formatQuery(q: Query): string {
  return [
    `status: ${q.status}`,
    `date: ${q.date}`,
    `range: ${q.range}`,
    ...(q.tags.length ? [`tags: ${q.tags.map((t) => `#${t}`).join(" ")}`] : []),
    `group: ${q.groupBy}`,
    `columns: ${q.columns.join(", ")}`,
  ].join("\n");
}

/** Reads a ```junkyard``` block. Unknown keys and values are reported in `errors`, never thrown. */
export function parseQuery(text: string): Query {
  let q: Query = presetQuery("finished-last-month");
  q = { ...q, status: "any", range: "any", groupBy: "none", columns: ["title", "tags", "priority", "deadline"] };
  const errors: string[] = [];
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
  const entries = lines.map((l) => {
    const i = l.indexOf(":");
    return i < 0 ? [l.toLowerCase(), ""] : [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()];
  });

  // A preset sets the base; other keys then override it.
  const preset = entries.find(([k]) => k === "preset")?.[1];
  if (preset) {
    if (preset in PRESETS) q = presetQuery(preset as PresetName);
    else errors.push(`Unknown preset "${preset}"`);
  }

  for (const [key, value] of entries) {
    const v = value!.toLowerCase();
    switch (key as (typeof KEYS)[number]) {
      case "preset":
        break;
      case "status":
        if ((STATUSES as readonly string[]).includes(v)) q.status = v as QueryStatus;
        else errors.push(`Unknown status "${value}"`);
        break;
      case "date":
        if ((DATES as readonly string[]).includes(v)) q.date = v as QueryDate;
        else errors.push(`Unknown date "${value}"`);
        break;
      case "range":
        if ((RANGES as readonly string[]).includes(v) || /^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(v)) q.range = v;
        else errors.push(`Unknown range "${value}"`);
        break;
      case "tags":
        q.tags = v.split(/[\s,]+/).map(normalizeTag).filter(Boolean);
        break;
      case "group":
        if ((GROUPS as readonly string[]).includes(v)) q.groupBy = v as GroupBy;
        else errors.push(`Unknown group "${value}"`);
        break;
      case "columns": {
        const cols = v.split(/[\s,]+/).filter(Boolean);
        const bad = cols.filter((c) => !(COLUMNS as readonly string[]).includes(c));
        if (bad.length) errors.push(`Unknown column ${bad.map((b) => `"${b}"`).join(", ")}`);
        const good = cols.filter((c) => (COLUMNS as readonly string[]).includes(c)) as Column[];
        if (good.length) q.columns = good;
        break;
      }
      default:
        errors.push(`Unknown option "${key}"`);
    }
  }
  return errors.length ? { ...q, errors } : q;
}

// ---------- Rendering ----------

const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export interface CellFormat {
  /** Formats a `YYYY-MM-DD` date (group headings and date cells). */
  dateFormat: (iso: IsoDate) => string;
}

export function cellText(t: Task, col: Column, f: CellFormat): string {
  switch (col) {
    case "title":
      return t.title;
    case "tags":
      return t.tags.map((x) => `#${x}`).join(" ");
    case "priority":
      return `P${t.priority}`;
    case "deadline":
      return t.deadline ? f.dateFormat(t.deadline) : "";
    case "created":
      return f.dateFormat(toIsoDate(new Date(t.created)));
    case "completed": {
      if (!t.completed) return "";
      const d = new Date(t.completed);
      return `${f.dateFormat(toIsoDate(d))} ${hm(d.getHours() * 60 + d.getMinutes())}`;
    }
    case "lane":
      return t.lane ? f.dateFormat(t.lane) : "";
    case "scheduled":
      return t.scheduled ? slotParts(t.scheduled).map((p) => `${hm(p.start)}–${hm(p.end)}`).join(", ") : "";
    case "duration":
      return t.duration ? `${t.duration} min` : "";
  }
}

export function groupLabel(key: string, groupBy: GroupBy, f: CellFormat): string {
  if (key === "") return groupBy === "tag" ? "No tags" : groupBy === "none" ? "" : "No date";
  if (groupBy === "day") return f.dateFormat(key);
  if (groupBy === "week") return `Week of ${f.dateFormat(key)}`;
  if (groupBy === "month") return key;
  if (groupBy === "tag") return `#${key}`;
  return key;
}

const escapeCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** A static Markdown rendering: one table per group, each under a heading with its count. */
export function toMarkdown(result: QueryResult, f: CellFormat): string {
  const cols = result.query.columns;
  const table = (rows: Task[]) =>
    [
      `| ${cols.map((c) => COLUMN_LABELS[c]).join(" | ")} |`,
      `| ${cols.map(() => "---").join(" | ")} |`,
      ...rows.map((t) => `| ${cols.map((c) => escapeCell(cellText(t, c, f))).join(" | ")} |`),
    ].join("\n");
  if (result.groups.length === 0) return "_No tasks match._";
  return result.groups
    .map((g) => {
      const label = groupLabel(g.key, result.query.groupBy, f);
      return label ? `### ${label} (${g.rows.length})\n\n${table(g.rows)}` : table(g.rows);
    })
    .join("\n\n");
}
