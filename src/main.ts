import { type Editor, MarkdownRenderChild, Notice, normalizePath, Plugin, requestUrl, TFile, type WorkspaceLeaf } from "obsidian";
import { mount, unmount } from "svelte";
import { get, writable, type Writable } from "svelte/store";
import { HistoryRecorder } from "./app/history";
import { PlanningService, type RoutineFillLedger } from "./app/planningService";
import { TaskService } from "./app/taskService";
import { TimelineService } from "./app/timelineService";
import { addDays, toIsoDate, weekDates } from "./domain/dates";
import type { IsoDate, Task } from "./domain/task";
import { formatQuery, presetQuery } from "./domain/query";
import QueryBlock from "./ui/components/QueryBlock.svelte";
import { ReportsView, VIEW_REPORTS } from "./ui/views/reportsView";
import { runDailyBackup } from "./infra/backups";
import { GitHubIssues } from "./infra/github";
import { SqliteStore } from "./infra/sqliteStore";
import { VaultTaskRepository } from "./infra/vaultRepository";
import { JunkyardSettingTab } from "./settings/settingTab";
import { mergeSettings, type JunkyardSettings } from "./settings/settings";
import type { JunkyardContext } from "./ui/context";
import { dayClock } from "./ui/dayClock";
import { sentMessage } from "./ui/format";
import { ColorModal } from "./ui/modals/colorModal";
import { MoveModal } from "./ui/modals/moveModal";
import { PullModal } from "./ui/modals/pullModal";
import { TaskModal } from "./ui/modals/taskModal";
import { JunkyardView, VIEW_JUNKYARD } from "./ui/views/junkyardView";
import { LanesView, VIEW_LANES } from "./ui/views/lanesView";
import { TimelineView, VIEW_TIMELINE } from "./ui/views/timelineView";

interface PluginData {
  settings?: Partial<JunkyardSettings>;
  /** Dates whose Routines were already filled automatically. */
  routineFilled?: IsoDate[];
}

const BACKUP_CHECK_MS = 60 * 60 * 1000;
/** How often to check whether the date rolled over while Obsidian stayed open. */
const DAY_CHECK_MS = 30 * 1000;

export default class JunkyardPlugin extends Plugin {
  settingsStore!: Writable<JunkyardSettings>;
  private data: PluginData = {};
  private store?: SqliteStore;
  private repo!: VaultTaskRepository;
  private tasks = writable<Task[]>([]);
  private day = dayClock();
  ctx!: JunkyardContext;

  async onload() {
    this.data = ((await this.loadData()) as PluginData | null) ?? {};
    this.settingsStore = writable(mergeSettings(this.data.settings));
    const settings = () => get(this.settingsStore);
    const clock = { now: () => new Date() };

    this.repo = new VaultTaskRepository(this.app, () => settings().taskFolder);
    // History goes to SQLite once it opens; until then nothing can change Tasks (views wait for layout-ready).
    const historyLog = {
      record: (e: Parameters<SqliteStore["record"]>[0]) => this.store?.record(e),
      list: (f?: Parameters<SqliteStore["list"]>[0]) => this.store?.list(f) ?? [],
    };
    const history = new HistoryRecorder(historyLog, clock);
    const taskService = new TaskService(this.repo, history, clock);
    const planning = new PlanningService(this.repo, taskService, history, settings, this.ledger());
    const timeline = new TimelineService(this.repo, history, settings);

    this.ctx = {
      app: this.app,
      tasks: this.tasks,
      settings: this.settingsStore,
      taskService,
      planning,
      timeline,
      issues: new GitHubIssues(requestUrl, () => settings().githubToken),
      today: () => this.day.current(),
      todayDate: this.day.date,
      updateSettings: (patch) => this.updateSettings(patch),
      openNote: (t) => void this.repo.open(t.id),
      newTask: (defaults) => new TaskModal(this.app, this.ctx, undefined, defaults?.tags).open(),
      editTask: (t) => new TaskModal(this.app, this.ctx, t).open(),
      pullDialog: (date, tags) => new PullModal(this.app, this.ctx, date, tags).open(),
      colorDialog: (date) => new ColorModal(this.app, this.ctx, date).open(),
      openTimeline: (date) => void this.activate(VIEW_TIMELINE, { date }),
      openLanes: (date) => void this.activate(VIEW_LANES, { date }),
      moveDialog: (t) => new MoveModal(this.app, this.ctx, t).open(),
      notify: (m, undo) => notice(m, undo),
      saveNote: (name, content) => this.saveNote(name, content),
      openReports: (queryText) => void this.activate(VIEW_REPORTS, queryText ? { query: queryText } : {}),
      focusDate: writable<IsoDate | null>(null),
    };

    this.registerView(VIEW_JUNKYARD, (leaf) => new JunkyardView(leaf, this.ctx));
    this.registerView(VIEW_LANES, (leaf) => new LanesView(leaf, this.ctx));
    this.registerView(VIEW_TIMELINE, (leaf) => new TimelineView(leaf, this.ctx));
    this.registerView(VIEW_REPORTS, (leaf) => new ReportsView(leaf, this.ctx));

    // ```junkyard``` blocks in any note render a live table of matching tasks.
    this.registerMarkdownCodeBlockProcessor("junkyard", (source, el, mdCtx) => {
      const child = new MarkdownRenderChild(el);
      let instance: ReturnType<typeof mount> | undefined;
      child.onload = () => {
        instance = mount(QueryBlock, { target: el, props: { ctx: this.ctx, source } });
      };
      child.onunload = () => {
        if (instance) void unmount(instance);
      };
      mdCtx.addChild(child);
    });

    this.addRibbonIcon("recycle", "Open Junkyard", () => void this.activate(VIEW_JUNKYARD));
    this.addRibbonIcon("columns-3", "Open Lanes", () => void this.activate(VIEW_LANES));
    this.addRibbonIcon("calendar-clock", "Open Timeline", () => void this.activate(VIEW_TIMELINE));
    this.addRibbonIcon("table", "Open Reports", () => void this.activate(VIEW_REPORTS));
    this.addCommand({ id: "open-junkyard", name: "Open Junkyard", callback: () => void this.activate(VIEW_JUNKYARD) });
    this.addCommand({ id: "open-lanes", name: "Open Lanes", callback: () => void this.activate(VIEW_LANES) });
    this.addCommand({ id: "open-timeline", name: "Open Timeline", callback: () => void this.activate(VIEW_TIMELINE) });
    this.addCommand({ id: "new-task", name: "New task", callback: () => this.ctx.newTask() });
    this.addCommand({ id: "open-reports", name: "Open Reports", callback: () => void this.activate(VIEW_REPORTS) });
    this.addCommand({ id: "open-planner", name: "Open planner layout", callback: () => void this.openPlanner() });
    this.addCommand({
      id: "insert-query",
      name: "Insert query block",
      editorCallback: (editor: Editor) =>
        editor.replaceSelection(`\`\`\`junkyard\n${formatQuery(presetQuery("finished-last-month"))}\n\`\`\`\n`),
    });
    this.addCommand({ id: "pull-into-today", name: "Pull into today…", callback: () => this.ctx.pullDialog(this.ctx.today()) });
    this.addCommand({
      id: "send-today-to-timeline",
      name: "Send today's Lane to the Timeline",
      callback: () => void this.sendToTimeline(this.ctx.today()),
    });
    this.addCommand({ id: "backup-now", name: "Back up the database now", callback: () => void this.backup(true) });
    this.addCommand({ id: "rebuild-index", name: "Rebuild the database index from notes", callback: () => this.reindex() });

    this.addSettingTab(new JunkyardSettingTab(this.app, this));
    this.app.workspace.onLayoutReady(() => void this.start(history));
  }

  async onunload() {
    this.repo?.unload();
    await this.store?.close();
  }

  private async start(history: HistoryRecorder) {
    const dbPath = normalizePath(`${this.manifest.dir}/junkyard.db`);
    const adapter = this.app.vault.adapter;
    this.store = await SqliteStore.open({
      read: async () => ((await adapter.exists(dbPath)) ? new Uint8Array(await adapter.readBinary(dbPath)) : null),
      write: (data) => adapter.writeBinary(dbPath, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer),
    });

    await this.repo.load();
    this.store.reindex(this.repo.all());
    this.tasks.set(this.repo.all());
    this.register(
      this.repo.onChange((change) => {
        this.store?.apply(change);
        this.tasks.set(this.repo.all());
      }),
    );
    this.register(history.watchExternalEdits(this.repo));

    await this.startDay();
    this.registerInterval(window.setInterval(() => void this.backup(false), BACKUP_CHECK_MS));
    this.registerInterval(
      window.setInterval(() => {
        if (this.day.tick()) void this.startDay();
      }, DAY_CHECK_MS),
    );
  }

  /** Runs on load and again whenever the date rolls over: returns past Lanes' leftovers, fills Routines, backs up. */
  private async startDay() {
    const rolled = await this.ctx.planning.rollOver(this.ctx.today());
    if (rolled > 0) new Notice(`Junkyard: ${rolled} unfinished task${rolled === 1 ? "" : "s"} from past days went back to the Junkyard.`);
    await this.fillUpcomingRoutines();
    await this.backup(false);
  }

  /** Fills Routines for the coming week, once per date. */
  async fillUpcomingRoutines() {
    const s = get(this.settingsStore);
    const today = this.ctx.today();
    const dates = [...weekDates(today, s.weekStart), ...weekDates(addDays(today, 7), s.weekStart)];
    await this.ctx.planning.autoFillRoutines(dates, today);
  }

  async sendToTimeline(date: IsoDate) {
    const r = await this.ctx.timeline.send(date);
    new Notice(sentMessage(r.placed, r.unscheduled.length));
  }

  async updateSettings(patch: Partial<JunkyardSettings>) {
    this.settingsStore.update((s) => ({ ...s, ...patch }));
    this.data.settings = get(this.settingsStore);
    await this.saveData(this.data);
  }

  private reindex() {
    this.store?.reindex(this.repo.all());
    new Notice("Junkyard: database index rebuilt from notes.");
  }

  private async backup(force: boolean) {
    if (!this.store) return;
    await this.store.flush();
    const s = get(this.settingsStore);
    const folder = normalizePath(s.backupFolder);
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(folder))) await this.app.vault.createFolder(folder).catch(() => undefined);
    const today = this.ctx.today();
    if (force) {
      const name = `junkyard-${today}.db`;
      if (await adapter.exists(`${folder}/${name}`)) await adapter.remove(`${folder}/${name}`);
    }
    const wrote = await runDailyBackup(
      {
        list: async () => (await adapter.list(folder)).files.map((p) => p.slice(p.lastIndexOf("/") + 1)),
        write: async (name, data) =>
          adapter.writeBinary(`${folder}/${name}`, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer),
        remove: (name) => adapter.remove(`${folder}/${name}`),
      },
      today,
      s.backupRetention,
      () => this.store!.export(),
    );
    if (force && wrote) new Notice(`Junkyard: backup written to ${folder}.`);
  }

  private ledger(): RoutineFillLedger {
    return {
      wasFilled: (d) => (this.data.routineFilled ?? []).includes(d),
      markFilled: async (d) => {
        const cutoff = addDays(toIsoDate(new Date()), -14);
        this.data.routineFilled = [...(this.data.routineFilled ?? []).filter((x) => x >= cutoff), d];
        await this.saveData(this.data);
      },
    };
  }

  /** Lanes in the centre, the Junkyard graph on the left, the Timeline on the right. */
  private async openPlanner() {
    const { workspace } = this.app;
    for (const type of [VIEW_LANES, VIEW_TIMELINE, VIEW_JUNKYARD]) workspace.detachLeavesOfType(type);
    const lanes = workspace.getLeaf("tab");
    await lanes.setViewState({ type: VIEW_LANES, active: true });
    const timeline = workspace.createLeafBySplit(lanes, "vertical");
    await timeline.setViewState({ type: VIEW_TIMELINE });
    const graph = workspace.createLeafBySplit(lanes, "vertical", true);
    await graph.setViewState({ type: VIEW_JUNKYARD });
    workspace.setActiveLeaf(lanes, { focus: true });
  }

  private async saveNote(name: string, content: string) {
    const folder = normalizePath(get(this.settingsStore).reportsFolder);
    if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    const base = name.replace(/[\\/:*?"<>|#^[\]]/g, " ").trim() || "Report";
    let path = normalizePath(`${folder}/${base}.md`);
    for (let n = 2; this.app.vault.getAbstractFileByPath(path); n++) path = normalizePath(`${folder}/${base} (${n}).md`);
    const file = await this.app.vault.create(path, content);
    if (file instanceof TFile) await this.app.workspace.getLeaf("tab").openFile(file);
    new Notice(`Saved ${path}`);
  }

  private async activate(type: string, state: Record<string, unknown> = {}) {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(type)[0] ?? null;
    if (!leaf) leaf = workspace.getLeaf("tab");
    await leaf.setViewState({ type, active: true, state });
    await workspace.revealLeaf(leaf);
  }
}

/** A notice, optionally with an Undo button that runs once and dismisses it. */
function notice(message: string, undo?: () => void | Promise<void>) {
  if (!undo) {
    new Notice(message);
    return;
  }
  const frag = createFragment((f) => {
    f.createSpan({ text: message });
    const btn = f.createEl("button", { text: "Undo", cls: "jy-notice-undo" });
    btn.onclick = () => {
      btn.disabled = true;
      void Promise.resolve(undo()).then(() => n.hide());
    };
  });
  const n = new Notice(frag, 8000);
}
