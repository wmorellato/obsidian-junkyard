// Preview harness: mounts Junkyard's real views on in-memory data, styled by Obsidian's app.css.
// Build with `npm run preview`, then open preview/dist/index.html?view=lanes&theme=dark
import { mount } from "svelte";
import { get, writable } from "svelte/store";
import { HistoryRecorder } from "../src/app/history";
import { MemoryHistoryLog, MemoryTaskRepository } from "../src/app/memoryRepository";
import { PlanningService } from "../src/app/planningService";
import { TaskService } from "../src/app/taskService";
import { TimelineService } from "../src/app/timelineService";
import { addDays, fromIsoDate, toIsoDate } from "../src/domain/dates";
import type { Task } from "../src/domain/task";
import { DEFAULT_SETTINGS } from "../src/settings/settings";
import ColorForm from "../src/ui/components/ColorForm.svelte";
import Junkyard from "../src/ui/components/Junkyard.svelte";
import Lanes from "../src/ui/components/Lanes.svelte";
import QueryBlock from "../src/ui/components/QueryBlock.svelte";
import Reports from "../src/ui/components/Reports.svelte";
import { presetQuery } from "../src/domain/query";
import MoveForm from "../src/ui/components/MoveForm.svelte";
import PullForm from "../src/ui/components/PullForm.svelte";
import TaskForm from "../src/ui/components/TaskForm.svelte";
import Timeline from "../src/ui/components/Timeline.svelte";
import type { JunkyardContext } from "../src/ui/context";

Object.defineProperty(HTMLElement.prototype, "empty", { value(this: HTMLElement) { this.innerHTML = ""; } });

const params = new URLSearchParams(location.search);
const today = params.get("today") ?? toIsoDate(new Date());
document.body.classList.add(params.get("theme") === "dark" ? "theme-dark" : "theme-light");

let n = 0;
const t = (title: string, tags: string[], extra: Partial<Task> = {}): Task => ({
  id: `p${++n}`, title, tags, priority: 3, created: `2026-0${1 + (n % 3)}-0${1 + (n % 9)}T09:00:00Z`,
  status: "junkyard", pinned: false, description: "", ...extra,
});
const d = (k: number) => addDays(today, k);
const tasks: Task[] = [
  t("Write billing endpoint", ["backend", "api"], { status: "lane", lane: today, order: 0, priority: 1, deadline: d(1), description: "POST /invoices with idempotency keys. Reuse the retry middleware from payments." }),
  t("Review onboarding PR", ["review", "ui"], { status: "lane", lane: today, order: 1, pinned: true, issue: "https://github.com/owner/repo/pull/40", description: "Check focus order and the empty state copy." }),
  t("Migrate cron jobs to queue", ["backend", "infra"], { status: "lane", lane: today, order: 2, deadline: d(-1), priority: 2 }),
  t("Read RFC on event sourcing", ["focus", "reading"], { status: "lane", lane: today, order: 3 }),
  t("Fix flaky login test", ["backend", "tests"], { status: "warehouse", lane: today, completed: `${today}T08:40:00Z` }),
  t("Agent: migrate tests to vitest", ["backend", "tests"], { status: "lane", lane: today, order: 4, agentic: true, duration: 240, description: "Claude runs the migration; check in on the diff every hour." }),
  t("Agent: triage issue backlog", ["chore"], { status: "lane", lane: today, order: 5, agentic: true, duration: 120, issue: "https://github.com/owner/repo/issues/12" }),
  t("Agent: dependency upgrades", ["chore", "infra"], { status: "lane", lane: today, order: 6, agentic: true, duration: 90, scheduled: { start: 14 * 60, end: 15 * 60 + 30, fixed: true } }),
  t("Design tokens audit", ["ui", "design"], { status: "lane", lane: d(1), order: 0, description: "Inventory colours and spacing; propose a scale." }),
  t("Quarterly planning notes", ["planning"], { status: "lane", lane: d(1), order: 1, priority: 2, deadline: d(3) }),
  t("Pair on search indexing", ["backend", "search"], { status: "lane", lane: d(2), order: 0 }),
  t("Accessibility pass on forms", ["ui", "a11y"], { priority: 2, deadline: d(5), description: "Labels, error messages, contrast on disabled states." }),
  t("Spike: SQLite in the browser", ["backend", "spike"], { priority: 4 }),
  t("Clean up feature flags", ["backend", "chore"]),
  t("Write blog post on Lanes", ["writing"], { deadline: d(10) }),
  t("Interview candidate", ["hiring"], { priority: 1, deadline: d(2) }),
  t("Update dependency report", ["chore", "infra"]),
  t("Sketch Timeline zoom", ["ui", "design", "focus"]),
  t("Benchmark pull ordering", ["backend", "perf"], { priority: 3 }),
  t("Old idea nobody wants", ["misc"], { status: "scrapheap" }),
  ...[3, 3, 5, 9, 12, 12, 12, 18, 21, 27].map((day, i) =>
    t(["Ship invoices", "Review PR #42", "Fix login bug", "Sprint demo", "Write ADR", "Pair on search", "Update docs", "Release 1.4", "Retro notes", "Refactor pull"][i]!,
      [["backend"], ["review"], ["backend", "tests"], ["meeting"], ["writing"], ["backend", "search"], ["writing"], ["release"], ["meeting"], ["backend"]][i]!,
      { status: "warehouse", completed: new Date(fromIsoDate(today).getFullYear(), fromIsoDate(today).getMonth() - 1, day, 9 + i, 15).toISOString(),
        scheduled: { start: (9 + i) * 60, end: (10 + i) * 60, fixed: false } })),
  ...[1, 4, 8].map((day, i) =>
    t(["Plan Q1", "Customer call notes", "Tidy backlog"][i]!, [["planning"], ["meeting"], ["chore"]][i]!,
      { status: "warehouse", completed: new Date(fromIsoDate(today).getFullYear(), fromIsoDate(today).getMonth(), day, 14, 30).toISOString() })),
];

const settings = writable({
  ...DEFAULT_SETTINGS,
  locks: [{ id: "l1", name: "Lunch", weekdays: [1, 2, 3, 4, 5] as const, start: "12:00", end: "13:00" }],
  routines: [{ id: "r1", name: "Deep work", tag: "focus", weekdays: [1, 2, 3, 4, 5] as const, start: "09:00", end: "10:30" }],
} as typeof DEFAULT_SETTINGS);

const repo = new MemoryTaskRepository(tasks);
const clock = { now: () => new Date() };
const history = new HistoryRecorder(new MemoryHistoryLog(), clock);
const taskService = new TaskService(repo, history, clock);
const filled = new Set<string>();
const planning = new PlanningService(repo, taskService, history, () => get(settings), {
  wasFilled: (x) => filled.has(x),
  markFilled: async (x) => void filled.add(x),
});
const timeline = new TimelineService(repo, history, () => get(settings));
const store = writable(repo.all());
repo.onChange(() => store.set(repo.all()));

const log = (what: string) => () => console.log(`[preview] ${what}`);
const notify = (m: string) => console.log(`[preview] notice: ${m}`);
const ctx: JunkyardContext = {
  app: {} as JunkyardContext["app"],
  tasks: store,
  settings,
  taskService,
  planning,
  timeline,
  issues: {
    fetch: async (link) => {
      await new Promise((r) => setTimeout(r, 400));
      if (!link.includes("github.com") && !link.includes("#")) throw new Error("That isn't a GitHub issue link.");
      return { title: "Crash when saving an empty lane", description: "Steps to reproduce:\n\n1. Open Lanes\n2. …", tags: ["bug", "lanes"], url: "https://github.com/owner/repo/issues/12" };
    },
  },
  today: () => today,
  updateSettings: async (p) => settings.update((s) => ({ ...s, ...p })),
  openNote: log("open note"),
  newTask: log("new task"),
  editTask: log("edit task"),
  pullDialog: log("pull dialog"),
  colorDialog: log("colour dialog"),
  openTimeline: log("open timeline"),
  openLanes: log("open lanes"),
  moveDialog: log("move dialog"),
  saveNote: async (name) => console.log(`[preview] save note ${name}`),
  openReports: log("open reports"),
  focusDate: writable(null),
  notify,
};

const view = params.get("view") ?? "lanes";
const date = writable(today);

/** Mimics Obsidian's workspace leaf (for views) or modal (for forms). */
function shell(kind: "view" | "modal", title: string) {
  const root = document.getElementById("app")!;
  if (kind === "view") {
    root.className = "workspace-leaf-content";
    const content = root.createDiv?.() ?? root.appendChild(document.createElement("div"));
    content.className = "view-content jy-view";
    return content;
  }
  root.innerHTML = `<div class="modal-container mod-dim"><div class="modal-bg"></div><div class="modal jy-modal"><div class="modal-close-button"></div><div class="modal-title">${title}</div><div class="modal-content"></div></div></div>`;
  return root.querySelector<HTMLElement>(".modal-content")!;
}

await timeline.send(today);
if (view === "lanes") mount(Lanes, { target: shell("view", ""), props: { ctx, date } });
if (view === "timeline") mount(Timeline, { target: shell("view", ""), props: { ctx, date } });
if (view === "junkyard") mount(Junkyard, { target: shell("view", ""), props: { ctx, date } });
if (view === "task") mount(TaskForm, { target: shell("modal", "New task"), props: { ctx, close: log("close") } });
if (view === "edit") mount(TaskForm, { target: shell("modal", "Edit task"), props: { ctx, task: repo.all()[0], close: log("close") } });
if (view === "pull") mount(PullForm, { target: shell("modal", "Pull into today"), props: { ctx, date: today, presetTags: ["backend"], close: log("close") } });
if (view === "color") mount(ColorForm, { target: shell("modal", "Colour for today"), props: { ctx, date: today, close: log("close") } });
if (view === "move") mount(MoveForm, { target: shell("modal", "Move “Interview candidate”"), props: { ctx, task: repo.all().find((x) => x.title === "Interview candidate")!, close: log("close") } });
if (view === "reports") mount(Reports, { target: shell("view", ""), props: { ctx, query: writable(presetQuery("finished-last-month")) } });
if (view === "block") {
  const root = document.getElementById("app")!;
  root.innerHTML = `<div class="markdown-preview-view markdown-rendered" style="padding:32px;max-width:760px"><h2>Timesheet</h2><p>Everything I finished this month.</p><div id="block"></div></div>`;
  mount(QueryBlock, { target: document.getElementById("block")!, props: { ctx, source: "status: done\ndate: completed\nrange: this-month\ngroup: day\ncolumns: title, tags, completed" } });
}
