<script lang="ts">
  import { Menu } from "obsidian";
  import type { Writable } from "svelte/store";
  import { addDays, formatHm, weekdayOf, WEEKDAY_NAMES } from "../../domain/dates";
  import { durationOf, slotParts, type Interval, type Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { dragState } from "../dnd";
  import { formatDate, sentMessage } from "../format";
  import Icon from "./Icon.svelte";

  let { ctx, date }: { ctx: JunkyardContext; date: Writable<string> } = $props();
  const { tasks, settings, todayDate } = ctx;

  const SNAP = 5;
  const today = $derived($todayDate);
  // The services read the repository and settings directly; touching the stores makes these reactive.
  const frame = $derived.by(() => {
    void $settings;
    return ctx.timeline.frame($date);
  });
  const dayTasks = $derived.by(() => {
    void $tasks;
    return ctx.timeline.dayTasks($date);
  });
  const scheduled = $derived(dayTasks.filter((t) => t.scheduled));
  const hasAgentic = $derived(scheduled.some((t) => t.agentic));

  /** Agentic blocks overlap each other freely, so each takes a sub-column of the gutter: the first one free at its start. */
  const agenticColumns = $derived.by(() => {
    const blocks = scheduled.filter((t) => t.agentic).sort((a, b) => a.scheduled!.start - b.scheduled!.start);
    const ends: number[] = [];
    const column = new Map<string, number>();
    for (const t of blocks) {
      let c = ends.findIndex((end) => end <= t.scheduled!.start);
      if (c === -1) c = ends.length;
      ends[c] = t.scheduled!.end;
      column.set(t.id, c);
    }
    return { column, count: Math.max(1, ends.length) };
  });
  const unscheduled = $derived(dayTasks.filter((t) => !t.scheduled && t.status === "lane"));
  const past = $derived($date < today);
  const color = $derived($settings.laneColorOverrides[$date] ?? $settings.laneColors[weekdayOf($date)]);
  const pxPerMin = $derived($settings.timelineZoom / 60);

  // Visible range: Working Hours plus anything scheduled outside them, padded to whole hours.
  const range = $derived.by(() => {
    const starts = [frame.working?.start ?? 8 * 60, ...scheduled.map((t) => t.scheduled!.start)];
    const ends = [frame.working?.end ?? 18 * 60, ...scheduled.map((t) => t.scheduled!.end)];
    return { start: Math.floor(Math.min(...starts) / 60) * 60, end: Math.ceil(Math.max(...ends) / 60) * 60 };
  });
  const hours = $derived(Array.from({ length: (range.end - range.start) / 60 + 1 }, (_, i) => range.start + i * 60));
  const y = (m: number) => (m - range.start) * pxPerMin;

  let now = $state(minutesNow());
  function minutesNow() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
  $effect(() => {
    const id = window.setInterval(() => (now = minutesNow()), 60_000);
    return () => window.clearInterval(id);
  });

  // Moving and resizing blocks by hand.
  // A Task split around Locks moves as a whole; resizing changes its last piece.
  let drag = $state<{ id: string; mode: "move" | "resize"; startY: number; parts: Interval[] } | null>(null);
  let preview = $state<Interval[] | null>(null);
  const snap = (m: number) => Math.round(m / SNAP) * SNAP;

  /** Shifts every piece by `delta`, or with `resize` stretches the last piece (never below 15 minutes). */
  function adjust(parts: Interval[], delta: number, resize: boolean): Interval[] {
    if (!resize) return parts.map((p) => ({ start: p.start + delta, end: p.end + delta }));
    const last = parts[parts.length - 1]!;
    return [...parts.slice(0, -1), { start: last.start, end: Math.max(last.start + SNAP * 3, last.end + delta) }];
  }
  const sameAs = (a: Interval[], b: Interval[]) => a.length === b.length && a.every((p, i) => p.start === b[i]!.start && p.end === b[i]!.end);

  function beginBlockDrag(e: PointerEvent, task: Task, mode: "move" | "resize") {
    if (past || task.status !== "lane" || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = { id: task.id, mode, startY: e.clientY, parts: slotParts(task.scheduled!) };
    preview = drag.parts;
  }
  function moveBlockDrag(e: PointerEvent) {
    if (!drag) return;
    const delta = snap((e.clientY - drag.startY) / pxPerMin);
    preview = adjust(drag.parts, delta, drag.mode === "resize");
  }
  async function endBlockDrag() {
    if (!drag || !preview) return;
    const { id, parts } = drag;
    const next = preview;
    drag = null;
    preview = null;
    if (!sameAs(next, parts)) await ctx.timeline.place(id, $date, next);
  }

  // Dropping an Unscheduled task onto the grid.
  let grid: HTMLElement | undefined = $state();
  let dropAt = $state<number | null>(null);
  const minuteAt = (clientY: number) => snap(range.start + (clientY - grid!.getBoundingClientRect().top) / pxPerMin);
  function gridDragOver(e: DragEvent) {
    const t = dayTasks.find((x) => x.id === $dragState?.taskId);
    if (!t || past) return;
    e.preventDefault();
    dropAt = minuteAt(e.clientY);
  }
  async function gridDrop(e: DragEvent) {
    e.preventDefault();
    const t = dayTasks.find((x) => x.id === $dragState?.taskId);
    const at = dropAt;
    dropAt = null;
    if (!t || at === null) return;
    await ctx.timeline.place(t.id, $date, { start: at, end: at + durationOf(t, $settings.defaultDuration) });
  }

  function blockMenu(e: MouseEvent, task: Task) {
    const m = new Menu();
    m.addItem((i) => i.setTitle("Open note").setIcon("file-text").onClick(() => ctx.openNote(task)));
    if (task.status === "lane" && !past) {
      m.addItem((i) => i.setTitle("Mark as done").setIcon("check").onClick(() => ctx.taskService.complete(task.id)));
      m.addItem((i) => i.setTitle("Remove from Timeline").setIcon("calendar-x").onClick(() => ctx.timeline.unschedule(task.id)));
    }
    m.showAtMouseEvent(e);
  }

  async function send() {
    const r = await ctx.timeline.send($date);
    ctx.notify(sentMessage(r.placed, r.unscheduled.length));
  }

  /** Re-plans the rest of today: open blocks that aren't hand-placed move after the current time. */
  async function refresh() {
    const r = await ctx.timeline.refresh($date, minutesNow());
    ctx.notify(sentMessage(r.placed, r.unscheduled.length));
  }

  /** Arrow keys move a block by 5 minutes; with Shift they change its length. */
  async function blockKey(e: KeyboardEvent, task: Task) {
    if (e.key === "Enter") return ctx.openNote(task);
    if (past || task.status !== "lane" || !task.scheduled) return;
    const step = e.key === "ArrowDown" ? SNAP : e.key === "ArrowUp" ? -SNAP : 0;
    if (!step) return;
    e.preventDefault();
    await ctx.timeline.place(task.id, $date, adjust(slotParts(task.scheduled), step, e.shiftKey));
  }

  const partsOf = (t: Task) => (drag?.id === t.id && preview ? preview : slotParts(t.scheduled!));
</script>

<div class="jy-timeline" style:--jy-lane-color={color}>
  <div class="jy-toolbar">
    <div class="jy-toolbar-group">
      <button type="button" class="clickable-icon" aria-label="Previous day" onclick={() => date.set(addDays($date, -1))}><Icon name="chevron-left" /></button>
      <button type="button" class="jy-btn" onclick={() => date.set(today)}>Today</button>
      <button type="button" class="clickable-icon" aria-label="Next day" onclick={() => date.set(addDays($date, 1))}><Icon name="chevron-right" /></button>
      <h2 class="jy-toolbar-title">{formatDate($date, "dddd D MMMM")}</h2>
    </div>
    <div class="jy-toolbar-group">
      <button type="button" class="jy-btn" onclick={() => ctx.openLanes($date)}><Icon name="columns-3" /> Lanes</button>
      {#if $date === today}
        <button
          type="button"
          class="jy-btn"
          title="Move open blocks that aren't hand-placed to after the current time"
          onclick={refresh}
          disabled={!dayTasks.some((t) => t.status === "lane")}
        >
          <Icon name="refresh-cw" /> Refresh from now
        </button>
      {/if}
      {#if !past}
        <button type="button" class="jy-btn mod-cta" onclick={send} disabled={!dayTasks.some((t) => t.status === "lane")}>
          <Icon name="calendar-clock" /> Send to Timeline
        </button>
      {/if}
    </div>
  </div>

  {#if unscheduled.length}
    <section class="jy-unscheduled" aria-label="Unscheduled tasks">
      <header>
        <Icon name="alert-triangle" />
        <strong>{unscheduled.length} Unscheduled</strong>
        <span class="jy-muted">
          {frame.working ? "Didn't fit or not sent yet. Drag onto the grid to place by hand." : `No Working Hours on ${WEEKDAY_NAMES[weekdayOf($date)]}s.`}
        </span>
      </header>
      <ul>
        {#each unscheduled as task (task.id)}
          <li
            class="jy-chip"
            draggable={!past}
            ondragstart={(e) => {
              dragState.set({ taskId: task.id });
              e.dataTransfer?.setData("text/plain", task.title);
            }}
          >
            {task.title}
            <span class="jy-muted">{durationOf(task, $settings.defaultDuration)}m</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <div class="jy-timeline-scroll">
    <div
      class="jy-grid"
      class:has-agentic={hasAgentic}
      style:--jy-agentic-color={$settings.agenticColor}
      style:--jy-agentic-cols={agenticColumns.count}
      bind:this={grid}
      style:height="{y(range.end)}px"
      role="region"
      aria-label="Schedule"
      ondragover={gridDragOver}
      ondragleave={() => (dropAt = null)}
      ondrop={gridDrop}
      onpointermove={moveBlockDrag}
      onpointerup={endBlockDrag}
    >
      {#if frame.working}
        <div class="jy-working" style:top="{y(frame.working.start)}px" style:height="{(frame.working.end - frame.working.start) * pxPerMin}px"></div>
      {/if}

      {#each hours as h (h)}
        <div class="jy-hour" style:top="{y(h)}px"><span>{formatHm(h)}</span></div>
      {/each}

      {#each frame.locks as lock (lock.name + lock.start)}
        <div class="jy-band is-lock" style:top="{y(lock.start)}px" style:height="{(lock.end - lock.start) * pxPerMin}px">
          <span class="jy-band-label"><Icon name="lock" /> {lock.name}</span>
        </div>
      {/each}

      {#each frame.routines as r (r.name + r.start)}
        <div class="jy-band is-routine" style:top="{y(r.start)}px" style:height="{(r.end - r.start) * pxPerMin}px">
          <span class="jy-band-label"><Icon name="repeat" /> {r.name}</span>
          <span class="jy-band-tag">#{r.tag}</span>
        </div>
      {/each}

      {#each scheduled as task (task.id)}
        {@const parts = partsOf(task)}
        {#each parts as slot, i (i)}
        {@const piece = parts.length > 1 ? `${i + 1}/${parts.length}` : ""}
        <div
          class="jy-block"
          class:is-agentic={task.agentic}
          style:--jy-agentic-col={agenticColumns.column.get(task.id) ?? 0}
          title={task.agentic ? `Agentic: ${task.title}` : undefined}
          class:is-done={task.status === "warehouse"}
          class:is-fixed={task.scheduled?.fixed}
          class:is-dragging={drag?.id === task.id}
          class:is-short={(slot.end - slot.start) < 40}
          class:is-split={parts.length > 1}
          class:is-continued={i > 0}
          style:top="{y(slot.start)}px"
          style:height="{(slot.end - slot.start) * pxPerMin}px"
          role="button"
          tabindex="0"
          aria-label={`${task.agentic ? "Agentic: " : ""}${task.title}${piece && `, piece ${piece}`}, ${formatHm(slot.start)} to ${formatHm(slot.end)}. Arrow keys move it, Shift with arrows resizes.`}
          onpointerdown={(e) => beginBlockDrag(e, task, "move")}
          oncontextmenu={(e) => (e.preventDefault(), blockMenu(e, task))}
          ondblclick={() => ctx.openNote(task)}
          onkeydown={(e) => blockKey(e, task)}
        >
          <button
            type="button"
            class="jy-check"
            class:is-checked={task.status === "warehouse"}
            aria-label={task.status === "warehouse" ? "Mark as not done" : "Mark as done"}
            disabled={past}
            onpointerdown={(e) => e.stopPropagation()}
            onclick={() => (task.status === "warehouse" ? ctx.taskService.reopen(task.id, today) : ctx.taskService.complete(task.id))}
          >
            {#if task.status === "warehouse"}<Icon name="check" />{/if}
          </button>
          <div class="jy-block-body">
            <span class="jy-block-title">
              {#if task.agentic}<Icon name="bot" />{/if}
              {task.title}
            </span>
            <span class="jy-block-time">
              {formatHm(slot.start)}–{formatHm(slot.end)}
              {#if piece}<span class="jy-block-piece" title="Split around a Lock">{piece}</span>{/if}
              {#if task.scheduled?.fixed}<Icon name="pin" />{/if}
            </span>
            {#if task.tags.length && !task.agentic}<span class="jy-block-tags">{task.tags.map((t) => `#${t}`).join(" ")}</span>{/if}
          </div>
          <button
            type="button"
            class="jy-block-menu clickable-icon"
            aria-label="Block actions"
            onpointerdown={(e) => e.stopPropagation()}
            onclick={(e) => blockMenu(e, task)}
          >
            <Icon name="more-horizontal" />
          </button>
          {#if task.status === "lane" && !past && i === parts.length - 1}
            <div class="jy-block-resize" role="separator" aria-label="Resize" onpointerdown={(e) => beginBlockDrag(e, task, "resize")}></div>
          {/if}
        </div>
        {/each}
      {/each}

      {#if dropAt !== null}
        <div class="jy-drop-line" style:top="{y(dropAt)}px"><span>{formatHm(dropAt)}</span></div>
      {/if}

      {#if $date === today && now >= range.start && now <= range.end}
        <div class="jy-now" style:top="{y(now)}px" aria-hidden="true"></div>
      {/if}
    </div>
  </div>

  {#if dayTasks.length === 0}
    <p class="jy-hint">Nothing planned for this day. Fill its Lane first, then send it here.</p>
  {/if}
</div>
