<script lang="ts">
  import type { Writable } from "svelte/store";
  import { fillLane } from "../../domain/capacity";
  import { addDays, weekDates } from "../../domain/dates";
  import { byPullOrder, hasAllTags, type Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { formatDate } from "../format";
  import Icon from "./Icon.svelte";
  import JunkyardGraph from "./JunkyardGraph.svelte";

  let { ctx }: { ctx: JunkyardContext; date: Writable<string> } = $props();
  const { tasks, settings, todayDate } = ctx;

  type Area = "junkyard" | "warehouse" | "scrapheap";
  let area = $state<Area>("junkyard");
  let selectedTags = $state<string[]>([]);
  let selectedTasks = $state<string[]>([]);
  let search = $state("");
  const today = $derived($todayDate);
  let target = $state(ctx.today());
  // A past day can't take Tasks: when the date rolls over, move the target along.
  $effect(() => {
    if (target < today) target = today;
  });

  const junk = $derived($tasks.filter((t) => t.status === "junkyard"));
  const matching = $derived(junk.filter((t) => hasAllTags(t, selectedTags)));
  const targets = $derived([...weekDates(today, $settings.weekStart), ...weekDates(addDays(today, 7), $settings.weekStart)].filter((d) => d >= today));
  const listed = $derived(
    $tasks
      .filter((t) => t.status === area)
      .filter((t) => !search || t.title.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => ((b.completed ?? b.created) > (a.completed ?? a.created) ? 1 : -1)),
  );

  // Same dialog as the Lane menu, so the added / kept / returned preview is always shown first.
  const pull = () => ctx.pullDialog(target, selectedTags);

  async function sendSelected() {
    const picked = junk.filter((t) => selectedTasks.includes(t.id)).sort(byPullOrder);
    const moving = fillLane(ctx.taskService.laneTasks(target), picked, ctx.planning.laneBudget(target), ctx.planning.timing());
    for (const t of moving) await ctx.taskService.moveToLane(t.id, target);
    selectedTasks = [];
    ctx.notify(
      moving.length < picked.length
        ? `Moved ${moving.length}; ${picked.length - moving.length} didn't fit and stayed in the Junkyard.`
        : `Moved ${moving.length} task(s) into ${formatDate(target, "dddd D MMM")}.`,
    );
  }

  async function scrapSelected() {
    const ids = [...selectedTasks];
    for (const id of ids) await ctx.taskService.scrap(id);
    selectedTasks = [];
    ctx.notify(`Moved ${ids.length} task${ids.length === 1 ? "" : "s"} to the Scrapheap.`, async () => {
      for (const id of ids) await ctx.taskService.restore(id);
    });
  }

  const allTagCounts = $derived(
    [...junk.flatMap((t) => t.tags).reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map<string, number>())].sort(),
  );

  const restore = (t: Task) => (area === "scrapheap" ? ctx.taskService.restore(t.id) : ctx.taskService.reopen(t.id, today));
</script>

<div class="jy-junkyard">
  <div class="jy-toolbar">
    <div class="jy-toolbar-group">
      <div class="jy-segmented" role="tablist" aria-label="Area">
        {#each [["junkyard", "Junkyard"], ["warehouse", "Warehouse"], ["scrapheap", "Scrapheap"]] as [value, label] (value)}
          <button type="button" role="tab" aria-selected={area === value} class:is-active={area === value} onclick={() => (area = value as Area)}>
            {label}
            <span class="jy-muted">{$tasks.filter((t) => t.status === value).length}</span>
          </button>
        {/each}
      </div>
    </div>
    <div class="jy-toolbar-group jy-grow">
      <input class="jy-search" type="search" placeholder={area === "junkyard" ? "Highlight tasks…" : "Search…"} bind:value={search} />
    </div>
    <div class="jy-toolbar-group">
      <button type="button" class="jy-btn mod-cta" onclick={() => ctx.newTask({ tags: selectedTags })}><Icon name="plus" /> New task</button>
    </div>
  </div>

  {#if area === "junkyard"}
    {#if junk.length === 0}
      <div class="jy-empty is-large">
        <Icon name="recycle" />
        <h3>The Junkyard is empty</h3>
        <p>Every open task lives here until you pull it into a day. Tasks that share a tag cluster together.</p>
        <button type="button" class="jy-btn mod-cta" onclick={() => ctx.newTask()}>Create the first task</button>
      </div>
    {:else}
      <JunkyardGraph
        tasks={junk}
        bind:selectedTags
        bind:selectedTasks
        {search}
        tagColor={$settings.graphTagColor}
        taskColor={$settings.graphTaskColor}
        priorityColors={$settings.graphColorByPriority ? $settings.priorityColors : null}
        linkOpacity={$settings.graphLinkOpacity}
        onopen={(t) => ctx.openNote(t)}
      />
      <!-- Keyboard and screen-reader route to the same tag selection the canvas offers. -->
      <fieldset class="jy-sr-only">
        <legend>Select tags to pull</legend>
        {#each allTagCounts as [tag, count] (tag)}
          <label>
            <input
              type="checkbox"
              checked={selectedTags.includes(tag)}
              onchange={(e) =>
                (selectedTags = e.currentTarget.checked ? [...selectedTags, tag] : selectedTags.filter((x) => x !== tag))}
            />
            #{tag} ({count} task{count === 1 ? "" : "s"})
          </label>
        {/each}
      </fieldset>
    {/if}

    {#if selectedTags.length || selectedTasks.length}
      <div class="jy-selection" role="region" aria-label="Selection">
        {#if selectedTags.length}
          <div class="jy-selection-row">
            {#each selectedTags as tag (tag)}
              <button type="button" class="jy-tag is-removable" onclick={() => (selectedTags = selectedTags.filter((t) => t !== tag))}>#{tag} ×</button>
            {/each}
            <span class="jy-muted">{matching.length} task{matching.length === 1 ? "" : "s"} carry all of these</span>
          </div>
        {/if}
        {#if selectedTasks.length}
          <div class="jy-selection-row">
            <span>{selectedTasks.length} task{selectedTasks.length === 1 ? "" : "s"} selected</span>
          </div>
        {/if}
        <div class="jy-selection-row">
          <label class="jy-field-inline">
            Lane
            <select class="dropdown" bind:value={target}>
              {#each targets as d (d)}<option value={d}>{d === today ? "Today" : formatDate(d, "ddd D MMM")}</option>{/each}
            </select>
          </label>
          {#if selectedTags.length}
            <button type="button" class="jy-btn mod-cta" onclick={pull} title="Pull tasks carrying all selected tags, ordered by deadline, priority and age">
              <Icon name="magnet" /> Pull into Lane…
            </button>
          {/if}
          {#if selectedTasks.length}
            <button type="button" class="jy-btn" onclick={sendSelected}><Icon name="arrow-right" /> Move selected</button>
            <button type="button" class="jy-btn mod-warning" onclick={scrapSelected}><Icon name="trash-2" /> Scrap</button>
          {/if}
          <button type="button" class="jy-btn" onclick={() => ((selectedTags = []), (selectedTasks = []))}>Clear</button>
        </div>
      </div>
    {:else if junk.length}
      <p class="jy-hint">Click tags to select them · Shift-drag to box-select · Double-click a task to open its note</p>
    {/if}
  {:else}
    <div class="jy-list">
      {#each listed as task (task.id)}
        <div class="jy-list-row">
          <button type="button" class="jy-list-title" onclick={() => ctx.openNote(task)}>{task.title}</button>
          <span class="jy-list-tags">{task.tags.map((t) => `#${t}`).join(" ")}</span>
          <span class="jy-muted">
            {area === "warehouse" && task.completed ? `Done ${formatDate(task.completed, "D MMM YYYY, HH:mm")}` : formatDate(task.created, $settings.createdDateFormat)}
          </span>
          <button type="button" class="jy-btn" onclick={() => restore(task)}>
            <Icon name={area === "scrapheap" ? "archive-restore" : "rotate-ccw"} />
            {area === "scrapheap" ? "Restore" : "Reopen"}
          </button>
        </div>
      {:else}
        <p class="jy-empty">
          {area === "warehouse" ? "Completed tasks land here with the time you finished them." : "Scrapped tasks land here. Nothing is ever deleted."}
        </p>
      {/each}
    </div>
  {/if}
</div>
