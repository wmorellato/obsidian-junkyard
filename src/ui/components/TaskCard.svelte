<script lang="ts">
  import { Menu } from "obsidian";
  import type { Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { describeDeadline, formatDate, priorityLabel } from "../format";
  import Icon from "./Icon.svelte";

  let {
    task,
    ctx,
    today,
    createdFormat,
    descriptionLines,
    readonly = false,
    ondragstart,
  }: {
    task: Task;
    ctx: JunkyardContext;
    today: string;
    createdFormat: string;
    descriptionLines: number;
    readonly?: boolean;
    ondragstart?: (e: DragEvent, task: Task) => void;
  } = $props();

  const { settings } = ctx;
  let expanded = $state(false);
  let descEl: HTMLElement | undefined = $state();
  let overflowing = $state(false);

  const deadline = $derived(task.deadline ? describeDeadline(task.deadline, today) : null);
  const done = $derived(task.status === "warehouse");

  $effect(() => {
    // Re-measure when the text or line clamp changes.
    void task.description;
    void descriptionLines;
    if (descEl && !expanded) overflowing = descEl.scrollHeight > descEl.clientHeight + 1;
  });

  function menu(e: MouseEvent) {
    const m = new Menu();
    m.addItem((i) => i.setTitle("Open note").setIcon("file-text").onClick(() => ctx.openNote(task)));
    m.addItem((i) => i.setTitle("Edit…").setIcon("pencil").onClick(() => ctx.editTask(task)));
    if (task.status === "junkyard" || (task.status === "lane" && !readonly)) {
      m.addItem((i) => i.setTitle("Move to…").setIcon("calendar-arrow-up").onClick(() => ctx.moveDialog(task)));
    }
    if (task.status === "lane") {
      m.addItem((i) =>
        i
          .setTitle(task.pinned ? "Unpin" : "Pin")
          .setIcon(task.pinned ? "pin-off" : "pin")
          .onClick(() => ctx.taskService.setPinned(task.id, !task.pinned)),
      );
      m.addItem((i) =>
        i.setTitle("Return to Junkyard").setIcon("undo-2").onClick(() => ctx.taskService.returnToJunkyard(task.id)),
      );
    }
    if (done) m.addItem((i) => i.setTitle("Reopen").setIcon("rotate-ccw").onClick(() => ctx.taskService.reopen(task.id, today)));
    m.addSeparator();
    m.addItem((i) =>
      i.setTitle("Scrap").setIcon("trash-2").setWarning(true).onClick(() => scrap()),
    );
    m.showAtMouseEvent(e);
  }

  async function scrap() {
    const before = { status: task.status, lane: task.lane, order: task.order, pinned: task.pinned };
    await ctx.taskService.scrap(task.id);
    ctx.notify(`“${task.title}” moved to the Scrapheap.`, async () => {
      await ctx.taskService.restore(task.id);
      if (before.status === "lane" && before.lane) {
        await ctx.taskService.moveToLane(task.id, before.lane, before.order);
        if (!before.pinned) await ctx.taskService.setPinned(task.id, false);
      }
    });
  }

  const showPriority = $derived(task.priority <= $settings.showPriorityUpTo);

  function toggleDone() {
    if (readonly) return;
    if (done) void ctx.taskService.reopen(task.id, today);
    else void ctx.taskService.complete(task.id);
  }
</script>

<article
  class="jy-card"
  class:is-agentic={task.agentic}
  style:--jy-agentic-color={$settings.agenticColor}
  class:is-done={done}
  class:is-expanded={expanded}
  draggable={!readonly && !done}
  ondragstart={(e) => ondragstart?.(e, task)}
  oncontextmenu={(e) => (e.preventDefault(), menu(e))}
  ondblclick={() => ctx.openNote(task)}
  style:--jy-desc-lines={descriptionLines}
  data-task-id={task.id}
>
  <header class="jy-card-head">
    <button
      type="button"
      class="jy-check"
      class:is-checked={done}
      aria-label={done ? "Mark as not done" : "Mark as done"}
      disabled={readonly}
      onclick={toggleDone}
    >
      {#if done}<Icon name="check" />{/if}
    </button>
    <h4 class="jy-card-title" title={task.agentic ? `Agentic: ${task.title}` : task.title}>
      {#if task.agentic}<span class="jy-agentic-mark"><Icon name="bot" label="Agentic" /></span>{/if}
      {task.title}
    </h4>
    <button type="button" class="jy-card-menu clickable-icon" aria-label="Task actions" onclick={menu}>
      <Icon name="more-horizontal" />
    </button>
  </header>

  <!-- Key details first, right under the title: priority, deadline, pin, then tags. -->
  <div class="jy-card-meta">
    {#if showPriority}
      <span class="jy-priority" style:--jy-priority-color={$settings.priorityColors[task.priority]} title={`Priority ${task.priority}`}>{priorityLabel(task.priority)}</span>
    {/if}
    {#if deadline}
      <span class="jy-deadline" data-state={deadline.state}><Icon name="flag" />{deadline.label}</span>
    {/if}
    {#if task.pinned}<span class="jy-pinned" title="Pinned: a Pull never removes it"><Icon name="pin" /></span>{/if}
    {#if task.issue}
      <a class="jy-issue-link" href={task.issue} target="_blank" rel="noopener" title={`Open issue: ${task.issue}`} aria-label="Open GitHub issue" draggable="false"><Icon name="circle-dot" /></a>
    {/if}
    {#if task.tags.length}
      <ul class="jy-card-tags" aria-label="Tags">
        {#each task.tags as tag (tag)}<li class="jy-tag">#{tag}</li>{/each}
      </ul>
    {/if}
    {#if $settings.showCreatedDate}
      <span class="jy-created" title="Created">{formatDate(task.created, createdFormat)}</span>
    {/if}
  </div>

  {#if descriptionLines > 0}
    <!-- Always rendered (empty when there's no description) so every card keeps the same height. -->
    <p class="jy-card-desc" bind:this={descEl}>{task.description}</p>
  {/if}
  {#if task.description && (overflowing || expanded)}
    <button type="button" class="jy-card-more" onclick={() => (expanded = !expanded)}>
      {expanded ? "Show less" : "Show more"}
    </button>
  {/if}
</article>
