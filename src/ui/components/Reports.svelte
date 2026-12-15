<script lang="ts">
  import type { Writable } from "svelte/store";
  import {
    COLUMN_LABELS, COLUMNS, formatQuery, PRESETS, presetQuery, resolveRange, runQuery, toMarkdown,
    type Column, type PresetName, type Query,
  } from "../../domain/query";
  import type { JunkyardContext } from "../context";
  import { allTags, formatDate } from "../format";
  import Icon from "./Icon.svelte";
  import QueryResults from "./QueryResults.svelte";
  import TagPicker from "./TagPicker.svelte";

  let { ctx, query }: { ctx: JunkyardContext; query: Writable<Query> } = $props();
  const { tasks, settings, todayDate } = ctx;

  const RANGE_LABELS: Record<string, string> = {
    any: "Any time", today: "Today", "this-week": "This week", "last-week": "Last week", "this-month": "This month",
    "last-month": "Last month", "last-7-days": "Last 7 days", "last-30-days": "Last 30 days", "before-today": "Before today",
    custom: "Custom dates…",
  };

  let preset = $state<PresetName | "">("finished-last-month");
  let custom = $state({ from: "", to: "" });
  const isCustom = $derived($query.range.includes(".."));
  const rangeChoice = $derived(isCustom ? "custom" : $query.range);

  const today = $derived($todayDate);
  const known = $derived(allTags($tasks));
  const result = $derived(runQuery($tasks, $query, today, $settings.weekStart));
  const fmt = (iso: string) => formatDate(iso, $settings.reportDateFormat);
  const span = $derived(result.range && result.range.from !== "0000-01-01" ? `${fmt(result.range.from)} – ${fmt(result.range.to)}` : "");

  function set(patch: Partial<Query>, keepPreset = false) {
    query.update((q) => ({ ...q, ...patch }));
    if (!keepPreset) preset = "";
  }

  function applyPreset(name: PresetName | "") {
    preset = name;
    if (name) query.set(presetQuery(name));
  }

  function setRange(choice: string) {
    if (choice !== "custom") return set({ range: choice });
    const r = resolveRange($query.range, today, $settings.weekStart) ?? { from: today, to: today };
    custom = { from: r.from === "0000-01-01" ? today : r.from, to: r.to };
    set({ range: `${custom.from}..${custom.to}` });
  }

  function toggleColumn(c: Column) {
    const cols = $query.columns.includes(c) ? $query.columns.filter((x) => x !== c) : COLUMNS.filter((x) => x === c || $query.columns.includes(x));
    if (cols.length) set({ columns: cols });
  }

  const title = $derived(preset ? PRESETS[preset].label : "Junkyard report");

  async function saveTable() {
    const body = `${span ? `_${span} · ${result.total} task${result.total === 1 ? "" : "s"}_\n\n` : ""}${toMarkdown(result, { dateFormat: fmt })}\n`;
    await ctx.saveNote(`${title} ${today}`, `# ${title}\n\n${body}`);
  }

  async function saveLive() {
    await ctx.saveNote(title, `# ${title}\n\n\`\`\`junkyard\n${formatQuery($query)}\n\`\`\`\n`);
  }
</script>

<div class="jy-reports">
  <div class="jy-toolbar">
    <div class="jy-toolbar-group">
      <h2 class="jy-toolbar-title">Reports</h2>
    </div>
    <div class="jy-toolbar-group">
      <button type="button" class="jy-btn" onclick={saveLive} title="A note with a live query block that updates as tasks change">
        <Icon name="file-plus-2" /> Save as live note
      </button>
      <button type="button" class="jy-btn mod-cta" onclick={saveTable} disabled={result.total === 0} title="A note with a Markdown table of these results, as they are now">
        <Icon name="table" /> Save as table
      </button>
    </div>
  </div>

  <div class="jy-reports-body">
    <form class="jy-query" onsubmit={(e) => e.preventDefault()} aria-label="Query">
      <label class="jy-field">
        <span>Preset</span>
        <select class="dropdown" value={preset} onchange={(e) => applyPreset(e.currentTarget.value as PresetName | "")}>
          <option value="">Custom</option>
          {#each Object.entries(PRESETS) as [key, p] (key)}<option value={key}>{p.label}</option>{/each}
        </select>
      </label>

      <label class="jy-field">
        <span>Tasks</span>
        <select class="dropdown" value={$query.status} onchange={(e) => set({ status: e.currentTarget.value as Query["status"] })}>
          <option value="done">Done (Warehouse)</option>
          <option value="open">Open (Junkyard and Lanes)</option>
          <option value="planned">Planned (in a Lane)</option>
          <option value="scrapped">Scrapped</option>
          <option value="any">All</option>
        </select>
      </label>

      <div class="jy-field-row">
        <label class="jy-field">
          <span>By date</span>
          <select class="dropdown" value={$query.date} onchange={(e) => set({ date: e.currentTarget.value as Query["date"] })}>
            <option value="completed">Completed</option>
            <option value="created">Created</option>
            <option value="deadline">Deadline</option>
            <option value="lane">Lane date</option>
          </select>
        </label>
        <label class="jy-field">
          <span>Range</span>
          <select class="dropdown" value={rangeChoice} onchange={(e) => setRange(e.currentTarget.value)}>
            {#each Object.entries(RANGE_LABELS) as [key, label] (key)}<option value={key}>{label}</option>{/each}
          </select>
        </label>
      </div>

      {#if isCustom}
        <div class="jy-field-row">
          <label class="jy-field">
            <span>From</span>
            <input type="date" bind:value={custom.from} onchange={() => set({ range: `${custom.from}..${custom.to}` })} />
          </label>
          <label class="jy-field">
            <span>To</span>
            <input type="date" bind:value={custom.to} onchange={() => set({ range: `${custom.from}..${custom.to}` })} />
          </label>
        </div>
      {/if}

      <div class="jy-field">
        <span>Tags (all of them)</span>
        <TagPicker
          selected={$query.tags}
          {known}
          allowCreate={false}
          placeholder="Any tags"
          label="Tags"
          onchange={(tags: string[]) => set({ tags })}
        />
      </div>

      <label class="jy-field">
        <span>Group by</span>
        <select class="dropdown" value={$query.groupBy} onchange={(e) => set({ groupBy: e.currentTarget.value as Query["groupBy"] })}>
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
          <option value="tag">Tag</option>
          <option value="none">No grouping</option>
        </select>
      </label>

      <fieldset class="jy-field jy-columns">
        <legend>Columns</legend>
        <div class="jy-chips">
          {#each COLUMNS as c (c)}
            <button type="button" class="jy-chip-toggle" class:is-active={$query.columns.includes(c)} aria-pressed={$query.columns.includes(c)} onclick={() => toggleColumn(c)}>
              {COLUMN_LABELS[c]}
            </button>
          {/each}
        </div>
      </fieldset>
    </form>

    <section class="jy-reports-results" aria-live="polite">
      <header class="jy-results-summary">
        <strong>{result.total} task{result.total === 1 ? "" : "s"}</strong>
        {#if span}<span class="jy-muted">{span}</span>{/if}
      </header>
      <QueryResults {result} dateFormat={fmt} onopen={(t) => ctx.openNote(t)} />
    </section>
  </div>
</div>
