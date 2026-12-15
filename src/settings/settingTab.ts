import { type App, PluginSettingTab, Setting } from "obsidian";
import { get } from "svelte/store";
import { parseHm, WEEKDAY_NAMES, WEEKDAYS, type Weekday } from "../domain/dates";
import { PRIORITIES, type Priority } from "../domain/task";
import type JunkyardPlugin from "../main";
import { DEFAULT_SETTINGS, type JunkyardSettings, type RecurringBlock, type RoutineSetting } from "./settings";

const isTime = (v: string) => {
  try {
    parseHm(v);
    return true;
  } catch {
    return false;
  }
};

export class JunkyardSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: JunkyardPlugin,
  ) {
    super(app, plugin);
  }

  private get s(): JunkyardSettings {
    return get(this.plugin.settingsStore);
  }

  private save(patch: Partial<JunkyardSettings>, redraw = false) {
    void this.plugin.updateSettings(patch).then(() => redraw && this.redraw());
  }

  /** Rebuilds the tab without losing the reader's place: `display()` empties the container, which resets its scroll. */
  private redraw() {
    const scroller = this.containerEl;
    const top = scroller.scrollTop;
    this.display();
    scroller.scrollTop = top;
  }

  display(): void {
    const { containerEl: el } = this;
    el.empty();
    el.addClass("jy-settings");

    this.storage(el);
    this.taskDefaults(el);
    this.lanes(el);
    this.timeline(el);
    this.graph(el);
  }

  private storage(el: HTMLElement) {
    new Setting(el).setName("Storage").setHeading();
    new Setting(el)
      .setName("Task folder")
      .setDesc("Every task is a note in this folder. Changing it does not move existing notes.")
      .addText((t) => t.setPlaceholder(DEFAULT_SETTINGS.taskFolder).setValue(this.s.taskFolder).onChange((v) => this.save({ taskFolder: v.trim() || DEFAULT_SETTINGS.taskFolder })));
    new Setting(el)
      .setName("Backup folder")
      .setDesc("One copy of the database per day is written here. Use a folder that your sync or git setup includes.")
      .addText((t) => t.setPlaceholder(DEFAULT_SETTINGS.backupFolder).setValue(this.s.backupFolder).onChange((v) => this.save({ backupFolder: v.trim() || DEFAULT_SETTINGS.backupFolder })));
    new Setting(el)
      .setName("Reports folder")
      .setDesc("Where Reports saves notes (tables and live query notes).")
      .addText((t) => t.setPlaceholder(DEFAULT_SETTINGS.reportsFolder).setValue(this.s.reportsFolder).onChange((v) => this.save({ reportsFolder: v.trim() || DEFAULT_SETTINGS.reportsFolder })));
    new Setting(el)
      .setName("Report date format")
      .setDesc("Moment.js format for dates in Reports and query blocks.")
      .addMomentFormat((m) => m.setDefaultFormat(DEFAULT_SETTINGS.reportDateFormat).setValue(this.s.reportDateFormat).onChange((v) => this.save({ reportDateFormat: v || DEFAULT_SETTINGS.reportDateFormat })));
    new Setting(el)
      .setName("Backups to keep")
      .setDesc("Older daily backups are deleted.")
      .addSlider((s) => s.setLimits(1, 60, 1).setValue(this.s.backupRetention).setDynamicTooltip().onChange((v) => this.save({ backupRetention: v })));
  }

  private taskDefaults(el: HTMLElement) {
    new Setting(el).setName("Tasks").setHeading();
    new Setting(el)
      .setName("Default priority")
      .addDropdown((d) => {
        for (const p of PRIORITIES) d.addOption(String(p), `P${p}${p === 1 ? " (highest)" : p === 4 ? " (lowest)" : ""}`);
        d.setValue(String(this.s.defaultPriority)).onChange((v) => this.save({ defaultPriority: Number(v) as Priority }));
      });
    new Setting(el)
      .setName("Default duration")
      .setDesc("Minutes a task takes on the Timeline unless it sets its own.")
      .addText((t) => numberInput(t.inputEl, this.s.defaultDuration, 5, (v) => this.save({ defaultDuration: v })));
    new Setting(el)
      .setName("Break")
      .setDesc("Minutes of rest inserted after each task. No Break is added before a Lock, a Routine boundary or the end of the day.")
      .addText((t) => numberInput(t.inputEl, this.s.breakMinutes, 0, (v) => this.save({ breakMinutes: v })));
    new Setting(el)
      .setName("Split tasks around Locks")
      .setDesc("When a task is too long for any free stretch of the day, place it in pieces on either side of Locks instead of leaving it Unscheduled. Pieces are at least 15 minutes.")
      .addToggle((t) => t.setValue(this.s.splitAroundLocks).onChange((v) => this.save({ splitAroundLocks: v })));
    new Setting(el)
      .setName("Show priority on cards")
      .setDesc("Badges for lower priorities add noise to a planning board.")
      .addDropdown((d) =>
        d
          .addOptions({ "1": "P1 only", "2": "P1 and P2", "3": "P1 to P3", "4": "All priorities" })
          .setValue(String(this.s.showPriorityUpTo))
          .onChange((v) => this.save({ showPriorityUpTo: Number(v) as Priority })),
      );
    new Setting(el)
      .setName("Show creation date on cards")
      .addToggle((t) => t.setValue(this.s.showCreatedDate).onChange((v) => this.save({ showCreatedDate: v })));
    new Setting(el).setName("Priority colours").setDesc("Colour of the dot next to P1 to P4.").then((row) => {
      for (const p of PRIORITIES)
        row.addColorPicker((c) =>
          c.setValue(this.s.priorityColors[p]).onChange((v) => this.save({ priorityColors: { ...this.s.priorityColors, [p]: v } })),
        );
    });    new Setting(el)
      .setName("Agentic colour")
      .setDesc("Agentic tasks run on their own while you supervise. They use this colour on cards and the Timeline.")
      .addColorPicker((c) => c.setValue(this.s.agenticColor).onChange((v) => this.save({ agenticColor: v })))
      .addExtraButton((b) =>
        b.setIcon("rotate-ccw").setTooltip("Default").onClick(() => this.save({ agenticColor: DEFAULT_SETTINGS.agenticColor }, true)),
      );
    new Setting(el)
      .setName("GitHub token")
      .setDesc(
        "Optional. Lets new tasks be filled from issues in private repositories and raises GitHub's rate limit. A fine-grained token with read access to Issues is enough. Stored in plain text in this plugin's data.json, so it syncs with your vault settings.",
      )
      .addText((t) => {
        t.inputEl.type = "password";
        t.inputEl.autocomplete = "off";
        t.setPlaceholder("github_pat_…").setValue(this.s.githubToken).onChange((v) => this.save({ githubToken: v.trim() }));
      });
  }

  private lanes(el: HTMLElement) {
    new Setting(el).setName("Lanes").setHeading();
    new Setting(el)
      .setName("Week starts on")
      .addDropdown((d) => {
        for (const w of WEEKDAYS) d.addOption(String(w), WEEKDAY_NAMES[w]);
        d.setValue(String(this.s.weekStart)).onChange((v) => this.save({ weekStart: Number(v) as Weekday }));
      });
    new Setting(el).setName("Show weekends").addToggle((t) => t.setValue(this.s.showWeekends).onChange((v) => this.save({ showWeekends: v })));
    new Setting(el)
      .setName("Tasks per Lane on days without Working Hours")
      .setDesc("On days with Working Hours a Lane holds as much work as fits in them, minus Locks and Breaks. On other days it holds this many tasks. Agentic tasks never count.")
      .addSlider((s) => s.setLimits(1, 20, 1).setValue(this.s.laneMax).setDynamicTooltip().onChange((v) => this.save({ laneMax: v })));

    const perDay = new Setting(el).setName("Per-weekday limit and colour").setDesc("The limit applies only on days without Working Hours. Leave it empty to use the default above.");
    perDay.settingEl.addClass("jy-settings-stack");
    const grid = perDay.controlEl.createDiv({ cls: "jy-settings-weekdays" });
    for (const w of WEEKDAYS) {
      const row = grid.createDiv({ cls: "jy-settings-weekday" });
      row.createSpan({ text: WEEKDAY_NAMES[w].slice(0, 3) });
      const color = row.createEl("input", { type: "color", value: this.s.laneColors[w] });
      color.setAttr("aria-label", `${WEEKDAY_NAMES[w]} colour`);
      color.onchange = () => this.save({ laneColors: { ...this.s.laneColors, [w]: color.value } });
      const max = row.createEl("input", { type: "number", placeholder: String(this.s.laneMax) });
      max.setAttr("aria-label", `${WEEKDAY_NAMES[w]} limit`);
      max.min = "1";
      max.value = this.s.laneMaxByWeekday[w]?.toString() ?? "";
      max.onchange = () => {
        const next = { ...this.s.laneMaxByWeekday };
        const n = Number(max.value);
        if (max.value === "" || !(n >= 1)) delete next[w];
        else next[w] = Math.floor(n);
        this.save({ laneMaxByWeekday: next });
      };
    }

    new Setting(el)
      .setName("Palette")
      .setDesc("Colours offered when you pick a Lane colour. Comma-separated hex values.")
      .addTextArea((t) =>
        t.setValue(this.s.palette.join(", ")).onChange((v) => {
          const colors = v.split(",").map((c) => c.trim()).filter((c) => /^#[0-9a-f]{3,8}$/i.test(c));
          if (colors.length) this.save({ palette: colors });
        }),
      );
    new Setting(el)
      .setName("Description lines on cards")
      .setDesc("Longer descriptions are cut and can be expanded.")
      .addSlider((s) => s.setLimits(0, 8, 1).setValue(this.s.cardDescriptionLines).setDynamicTooltip().onChange((v) => this.save({ cardDescriptionLines: v })));
    new Setting(el)
      .setName("Lane date format")
      .setDesc("Moment.js format, e.g. ddd D MMM.")
      .addMomentFormat((m) => m.setDefaultFormat(DEFAULT_SETTINGS.laneDateFormat).setValue(this.s.laneDateFormat).onChange((v) => this.save({ laneDateFormat: v || DEFAULT_SETTINGS.laneDateFormat })));
    new Setting(el)
      .setName("Creation date format")
      .addMomentFormat((m) => m.setDefaultFormat(DEFAULT_SETTINGS.createdDateFormat).setValue(this.s.createdDateFormat).onChange((v) => this.save({ createdDateFormat: v || DEFAULT_SETTINGS.createdDateFormat })));
  }

  private timeline(el: HTMLElement) {
    new Setting(el).setName("Timeline").setHeading();
    new Setting(el)
      .setName("Zoom")
      .setDesc("Height of one hour, in pixels.")
      .addSlider((s) => s.setLimits(30, 200, 10).setValue(this.s.timelineZoom).setDynamicTooltip().onChange((v) => this.save({ timelineZoom: v })));

    const hours = new Setting(el).setName("Working Hours").setDesc("Tasks are only placed inside these hours. Turn a day off to leave it unscheduled.");
    hours.settingEl.addClass("jy-settings-stack");
    const grid = hours.controlEl.createDiv({ cls: "jy-settings-weekdays" });
    for (const w of WEEKDAYS) {
      const current = this.s.workingHours[w];
      const row = grid.createDiv({ cls: "jy-settings-weekday" });
      const on = row.createEl("input", { type: "checkbox" });
      on.checked = current !== null;
      on.setAttr("aria-label", `Work on ${WEEKDAY_NAMES[w]}`);
      row.createSpan({ text: WEEKDAY_NAMES[w].slice(0, 3) });
      const start = row.createEl("input", { type: "time", value: current?.start ?? "09:00" });
      const end = row.createEl("input", { type: "time", value: current?.end ?? "17:00" });
      start.disabled = end.disabled = !on.checked;
      const write = () => {
        start.disabled = end.disabled = !on.checked;
        if (on.checked && !(isTime(start.value) && isTime(end.value) && parseHm(start.value) < parseHm(end.value))) return;
        this.save({ workingHours: { ...this.s.workingHours, [w]: on.checked ? { start: start.value, end: end.value } : null } });
      };
      on.onchange = start.onchange = end.onchange = write;
    }

    this.blocks(el, "Locks", "Time when nothing is scheduled: lunch, meetings, commute.", "locks");
    this.blocks(el, "Routines", "Time reserved for tasks with one tag. Junkyard fills these Lanes automatically, once per day.", "routines");
  }

  private blocks(el: HTMLElement, title: string, desc: string, key: "locks" | "routines") {
    new Setting(el).setName(title).setDesc(desc).setHeading().addButton((b) =>
      b.setButtonText(key === "locks" ? "Add Lock" : "Add Routine").setCta().onClick(() => {
        const base: RecurringBlock = { id: crypto.randomUUID(), name: key === "locks" ? "Lunch" : "Deep work", weekdays: [1, 2, 3, 4, 5], start: key === "locks" ? "12:00" : "09:00", end: key === "locks" ? "13:00" : "11:00" };
        const list = [...this.s[key], key === "routines" ? ({ ...base, tag: "focus" } as RoutineSetting) : base];
        this.save({ [key]: list } as Partial<JunkyardSettings>, true);
      }),
    );

    const items = this.s[key] as (RecurringBlock & { tag?: string })[];
    if (!items.length) el.createEl("p", { cls: "setting-item-description jy-settings-empty", text: `No ${title} yet.` });

    for (const item of items) {
      const update = (patch: Partial<RecurringBlock & { tag: string }>, redraw = false) => {
        const list = (this.s[key] as (RecurringBlock & { tag?: string })[]).map((x) => (x.id === item.id ? { ...x, ...patch } : x));
        this.save({ [key]: list } as Partial<JunkyardSettings>, redraw);
      };
      const row = new Setting(el).setClass("jy-settings-block");
      row.addText((t) => t.setPlaceholder("Name").setValue(item.name).onChange((v) => update({ name: v })));
      if (key === "routines") row.addText((t) => t.setPlaceholder("tag").setValue(item.tag ?? "").onChange((v) => update({ tag: v.replace(/^#/, "").trim().toLowerCase() })));
      row.controlEl.createDiv({ cls: "jy-settings-days" }, (days) => {
        for (const w of WEEKDAYS) {
          const b = days.createEl("button", { text: WEEKDAY_NAMES[w].slice(0, 2), cls: item.weekdays.includes(w) ? "is-active" : "" });
          b.setAttr("aria-pressed", String(item.weekdays.includes(w)));
          b.setAttr("aria-label", WEEKDAY_NAMES[w]);
          b.onclick = () => {
            const next = item.weekdays.includes(w) ? item.weekdays.filter((x) => x !== w) : [...item.weekdays, w].sort();
            update({ weekdays: next as Weekday[] }, true);
          };
        }
      });
      for (const field of ["start", "end"] as const) {
        const input = row.controlEl.createEl("input", { type: "time", value: item[field] });
        input.setAttr("aria-label", field === "start" ? "Starts" : "Ends");
        input.onchange = () => isTime(input.value) && update({ [field]: input.value });
      }
      row.addExtraButton((b) => b.setIcon("trash-2").setTooltip("Remove").onClick(() => {
        this.save({ [key]: (this.s[key] as RecurringBlock[]).filter((x) => x.id !== item.id) } as Partial<JunkyardSettings>, true);
      }));
    }
  }

  private graph(el: HTMLElement) {
    new Setting(el).setName("Junkyard graph").setHeading();
    new Setting(el)
      .setName("Colour tasks by Priority")
      .setDesc("Task rings use the Priority colours. Turn off to use one task colour.")
      .addToggle((t) => t.setValue(this.s.graphColorByPriority).onChange((v) => this.save({ graphColorByPriority: v })));
    for (const [key, name] of [["graphTagColor", "Tag colour"], ["graphTaskColor", "Task colour"]] as const) {
      new Setting(el)
        .setName(name)
        .setDesc(this.s[key] ? "Custom colour." : "Follows your theme, like Obsidian's graph view.")
        .addColorPicker((c) => c.setValue(this.s[key] || "#888888").onChange((v) => this.save({ [key]: v }, true)))
        .addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip("Follow theme").onClick(() => this.save({ [key]: "" }, true)));
    }
    new Setting(el)
      .setName("Link visibility")
      .addSlider((s) => s.setLimits(0.05, 1, 0.05).setValue(this.s.graphLinkOpacity).setDynamicTooltip().onChange((v) => this.save({ graphLinkOpacity: v })));
    new Setting(el)
      .setName("Reset all settings")
      .setDesc("Restores every Junkyard setting to its default. Tasks and History are not touched.")
      .addButton((b) => b.setButtonText("Reset").setWarning().onClick(() => this.save({ ...DEFAULT_SETTINGS }, true)));
  }
}

function numberInput(input: HTMLInputElement, value: number, min: number, onChange: (v: number) => void) {
  input.type = "number";
  input.min = String(min);
  input.value = String(value);
  input.onchange = () => {
    const n = Number(input.value);
    if (Number.isFinite(n) && n >= min) onChange(Math.round(n));
  };
}
