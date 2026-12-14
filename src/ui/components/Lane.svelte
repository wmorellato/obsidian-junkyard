<script lang="ts">
  import { Menu } from "obsidian";
  import { isFull, laneLoad, type LaneBudget, type Timing } from "../../domain/capacity";
  import { byLaneOrder, type IsoDate, type Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { formatDate, sentMessage, usageDescription, usageLabel } from "../format";
  import { beginDrag, dragState } from "../dnd";
  import Icon from "./Icon.svelte";
  import TaskCard from "./TaskCard.svelte";

  let {
    ctx,
    date,
    tasks,
    today,
    color,
    budget,
    timing,
    dateFormat,
    createdFormat,
    descriptionLines,
    collapsed,
    ontoggle,
    filter,
  }: {
    ctx: JunkyardContext;
    date: IsoDate;
    tasks: Task[];
    today: IsoDate;
    color: string;
    budget: LaneBudget;
    timing: Timing;
    dateFormat: string;
    createdFormat: string;
    descriptionLines: number;
    collapsed: boolean;
    ontoggle: () => void;
    filter: (t: Task) => boolean;
  } = $props();

  const past = $derived(date < today);
  const isToday = $derived(date === today);
  const open = $derived(tasks.filter((t) => t.status === "lane").sort(byLaneOrder));
  const done = $derived(tasks.filter((t) => t.status === "warehouse"));
  const load = $derived(laneLoad(open, timing));
  const full = $derived(isFull(open, budget, timing));
  const over = $derived(budget.kind === "minutes" ? load.minutes > budget.capacity : load.count > budget.max);
  const agenticCount = $derived(open.filter((t) => t.agentic).length);

  let dropIndex = $state<number | null>(null);
  /** Why a drag hovering this Lane can't be dropped, shown instead of a silent no-drop cursor. */
  let refusal = $state<string | null>(null);
  $effect(() => {
    if (!$dragState) (refusal = null), (dropIndex = null);
  });
  let body: HTMLElement | undefined = $state();

  function indexAt(y: number): number {
    const cards = [...(body?.querySelectorAll<HTMLElement>(".jy-card-slot:not(.is-hidden)") ?? [])];
    const i = cards.findIndex((c) => {
      const r = c.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    return i === -1 ? cards.length : i;
  }

  function accepts(): boolean {
    const id = $dragState?.taskId;
    if (!id || past) return false;
    return ctx.planning.canAccept(date, id);
  }

  function onDragOver(e: DragEvent) {
    if (!$dragState) return;
    if (!accepts()) {
      refusal = past ? "Past days are read-only" : `Doesn't fit · ${usageLabel(load, budget)}`;
      return;
    }
    refusal = null;
    e.preventDefault();
    e.dataTransfer!.dropEffect = "move";
    dropIndex = indexAt(e.clientY);
  }

  async function onDrop(e: DragEvent) {
    e.preventDefault();
    const id = $dragState?.taskId;
    const at = dropIndex;
    dropIndex = null;
    refusal = null;
    if (!id || !accepts()) return;
    await ctx.taskService.moveToLane(id, date, at ?? undefined);
  }


  function laneMenu(e: MouseEvent) {
    const m = new Menu();
    if (!past) {
      m.addItem((i) => i.setTitle("Pull tasks by tag…").setIcon("magnet").onClick(() => ctx.pullDialog(date)));
      m.addItem((i) =>
        i.setTitle("Add Routine tasks").setIcon("repeat").onClick(async () => {
          const n = await ctx.planning.fillRoutines(date);
          ctx.notify(n ? `Added ${n} Routine task(s).` : "No Routine tasks to add.");
        }),
      );
      m.addItem((i) =>
        i.setTitle("Send to Timeline").setIcon("calendar-clock").onClick(async () => {
          const r = await ctx.timeline.send(date);
          ctx.notify(sentMessage(r.placed, r.unscheduled.length));
          ctx.openTimeline(date);
        }),
      );
      m.addSeparator();
    }
    m.addItem((i) => i.setTitle("Open Timeline").setIcon("eye").onClick(() => ctx.openTimeline(date)));
    m.addItem((i) => i.setTitle("Lane colour…").setIcon("palette").onClick(() => ctx.colorDialog(date)));
    if (!past && open.length) {
      m.addSeparator();
      m.addItem((i) =>
        i.setTitle("Return all to Junkyard").setIcon("undo-2").onClick(async () => {
          const moved = open.map((t) => ({ id: t.id, pinned: t.pinned }));
          for (const t of moved) await ctx.taskService.returnToJunkyard(t.id);
          ctx.notify(`Returned ${moved.length} task${moved.length === 1 ? "" : "s"} to the Junkyard.`, async () => {
            for (const [i, t] of moved.entries()) {
              await ctx.taskService.moveToLane(t.id, date, i);
              if (!t.pinned) await ctx.taskService.setPinned(t.id, false);
            }
          });
        }),
      );
    }
    m.showAtMouseEvent(e);
  }
</script>

<section
  class="jy-lane"
  class:is-today={isToday}
  class:is-past={past}
  class:is-collapsed={collapsed}
  class:is-full={full}
  class:is-refusing={refusal !== null}
  style:--jy-lane-color={color}
  aria-label={formatDate(date, "dddd D MMMM")}
>
  <header class="jy-lane-head">
    <button type="button" class="jy-lane-collapse clickable-icon" aria-label={collapsed ? "Expand lane" : "Collapse lane"} onclick={ontoggle}>
      <Icon name={collapsed ? "chevrons-left-right" : "chevrons-right-left"} />
    </button>
    <h3 class="jy-lane-title">
      <button type="button" class="jy-lane-title-btn" title="Show this day on the Timeline" onclick={() => ctx.focusDate.set(date)}>
        {formatDate(date, dateFormat)}
      </button>
      {#if isToday}<span class="jy-badge">Today</span>{/if}
    </h3>
    {#if !collapsed}
      <span class="jy-lane-count" class:is-full={full} class:is-over={over} title={usageDescription(load, budget)}>
        {usageLabel(load, budget)}
        {#if agenticCount}<span class="jy-lane-agentic" title="Agentic tasks run alongside and don't use up the Lane">+{agenticCount} agentic</span>{/if}
      </span>
      <button type="button" class="clickable-icon" aria-label="Lane actions" onclick={laneMenu}><Icon name="more-vertical" /></button>
    {/if}
  </header>

  {#if !collapsed}
    <div
      class="jy-lane-body"
      bind:this={body}
      role="list"
      ondragover={onDragOver}
      ondragleave={(e) => {
        if (!body?.contains(e.relatedTarget as Node)) (dropIndex = null), (refusal = null);
      }}
      ondrop={onDrop}
    >
      {#each open as task, i (task.id)}
        {#if dropIndex === i}<div class="jy-drop-marker"></div>{/if}
        <div role="listitem" class="jy-card-slot" class:is-hidden={!filter(task)}>
          <TaskCard {task} {ctx} {today} {createdFormat} {descriptionLines} readonly={past} ondragstart={beginDrag} />
        </div>
      {/each}
      {#if dropIndex === open.length}<div class="jy-drop-marker"></div>{/if}
      {#if refusal}<div class="jy-lane-refusal" role="status">{refusal}</div>{/if}

      {#if open.length === 0 && done.length === 0}
        <div class="jy-empty">
          {#if past}
            Nothing was planned.
          {:else}
            <p>Drag tasks here, or</p>
            <button type="button" class="jy-link" onclick={() => ctx.pullDialog(date)}>pull by tag</button>
          {/if}
        </div>
      {/if}

      {#if done.length}
        <details class="jy-lane-done">
          <summary>{done.length} done</summary>
          {#each done as task (task.id)}
            <TaskCard {task} {ctx} {today} {createdFormat} {descriptionLines} readonly={past} />
          {/each}
        </details>
      {/if}
    </div>
  {/if}
</section>
