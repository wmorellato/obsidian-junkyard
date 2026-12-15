<script lang="ts">
  import type { Writable } from "svelte/store";
  import { addDays, weekDates, weekdayOf } from "../../domain/dates";
  import { byPullOrder, hasAllTags, type Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { beginDrag, dragState } from "../dnd";
  import { allTags, formatDate } from "../format";
  import Icon from "./Icon.svelte";
  import TagPicker from "./TagPicker.svelte";
  import TaskCard from "./TaskCard.svelte";
  import Lane from "./Lane.svelte";

  let { ctx, date }: { ctx: JunkyardContext; date: Writable<string> } = $props();
  const { tasks, settings, todayDate } = ctx;

  let filterTags = $state<string[]>([]);
  let root: HTMLDivElement;
  let drawerOpen = $state(true);
  $effect(() => {
    // On narrow panes (phones, split panes) start with the drawer closed so the Lanes stay usable.
    if (root && root.clientWidth > 0 && root.clientWidth < 720) drawerOpen = false;
  });
  let drawerQuery = $state("");
  let collapsed = $state<Record<string, boolean>>({});
  let drawerDrop = $state(false);

  const today = $derived($todayDate);
  const dates = $derived(
    weekDates($date, $settings.weekStart).filter((d) => $settings.showWeekends || ![0, 6].includes(weekdayOf(d))),
  );
  const known = $derived(allTags($tasks));
  const filter = (t: Task) => hasAllTags(t, filterTags);
  const junkyard = $derived(
    $tasks
      .filter((t) => t.status === "junkyard" && filter(t))
      .filter((t) => !drawerQuery || t.title.toLowerCase().includes(drawerQuery.toLowerCase()))
      .sort(byPullOrder),
  );
  const range = $derived(
    dates.length ? `${formatDate(dates[0]!, "D MMM")} – ${formatDate(dates[dates.length - 1]!, "D MMM YYYY")}` : "",
  );

  $effect(() => {
    void ctx.planning.autoFillRoutines(dates, today);
  });

  const laneTasks = (d: string) => $tasks.filter((t) => t.lane === d && (t.status === "lane" || t.status === "warehouse"));
  const budgetOf = (d: string) => {
    void $settings; // the service reads settings directly; touching the store keeps this reactive
    return ctx.planning.laneBudget(d);
  };
  const laneColor = (d: string) => $settings.laneColorOverrides[d] ?? $settings.laneColors[weekdayOf(d)];


  async function dropOnDrawer(e: DragEvent) {
    e.preventDefault();
    drawerDrop = false;
    const id = $dragState?.taskId;
    const t = id && $tasks.find((x) => x.id === id);
    if (t && t.status === "lane") await ctx.taskService.returnToJunkyard(t.id);
  }
</script>

<div class="jy-lanes" bind:this={root}>
  <div class="jy-toolbar">
    <div class="jy-toolbar-group">
      <button type="button" class="clickable-icon" aria-label="Previous week" onclick={() => date.set(addDays($date, -7))}><Icon name="chevron-left" /></button>
      <button type="button" class="jy-btn" onclick={() => date.set(today)}>This week</button>
      <button type="button" class="clickable-icon" aria-label="Next week" onclick={() => date.set(addDays($date, 7))}><Icon name="chevron-right" /></button>
      <h2 class="jy-toolbar-title">{range}</h2>
    </div>
    <div class="jy-toolbar-group jy-grow">
      <Icon name="filter" />
      <TagPicker bind:selected={filterTags} {known} placeholder="Filter by tag" label="Filter Lanes by tag" allowCreate={false} />
    </div>
    <div class="jy-toolbar-group">
      <button type="button" class="jy-btn" class:is-active={drawerOpen} aria-pressed={drawerOpen} onclick={() => (drawerOpen = !drawerOpen)}>
        <Icon name="panel-left" /> Junkyard
      </button>
      <button type="button" class="jy-btn mod-cta" onclick={() => ctx.newTask({ tags: filterTags })}><Icon name="plus" /> New task</button>
    </div>
  </div>

  <div class="jy-board">
    {#if drawerOpen}
      <aside
        class="jy-drawer"
        class:is-drop={drawerDrop}
        aria-label="Junkyard"
        ondragover={(e) => {
          const t = $tasks.find((x) => x.id === $dragState?.taskId);
          if (t?.status === "lane") (e.preventDefault(), (drawerDrop = true));
        }}
        ondragleave={() => (drawerDrop = false)}
        ondrop={dropOnDrawer}
      >
        <header class="jy-drawer-head">
          <h3>Junkyard <span class="jy-muted">{junkyard.length}</span></h3>
          <input class="jy-search" type="search" placeholder="Search titles" bind:value={drawerQuery} />
        </header>
        <div class="jy-drawer-body">
          {#each junkyard as task (task.id)}
            <TaskCard {task} {ctx} {today} createdFormat={$settings.createdDateFormat} descriptionLines={2} ondragstart={beginDrag} />
          {:else}
            <p class="jy-empty">
              {filterTags.length || drawerQuery ? "No open tasks match the filter." : "The Junkyard is empty. Create a task to get started."}
            </p>
          {/each}
        </div>
      </aside>
    {/if}

    <div class="jy-lane-row">
      {#each dates as d (d)}
        <Lane
          {ctx}
          date={d}
          tasks={laneTasks(d)}
          {today}
          color={laneColor(d)}
          budget={budgetOf(d)}
          timing={{ defaultDuration: $settings.defaultDuration, breakMinutes: $settings.breakMinutes }}
          dateFormat={$settings.laneDateFormat}
          createdFormat={$settings.createdDateFormat}
          descriptionLines={$settings.cardDescriptionLines}
          {filter}
          collapsed={collapsed[d] ?? false}
          ontoggle={() => (collapsed[d] = !collapsed[d])}
        />
      {/each}
    </div>
  </div>
</div>
