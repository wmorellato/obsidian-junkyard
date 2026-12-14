<script lang="ts">
  import { get } from "svelte/store";
  import { addDays, weekDates } from "../../domain/dates";
  import type { Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { formatDate, usageLabel } from "../format";

  let { ctx, task, close }: { ctx: JunkyardContext; task: Task; close: () => void } = $props();
  const s = get(ctx.settings);
  const today = ctx.today();
  const days = [...weekDates(today, s.weekStart), ...weekDates(addDays(today, 7), s.weekStart)].filter((d) => d >= today).slice(0, 7);
  let other = $state("");
  let error = $state("");

  const usage = (d: string) => {
    const u = ctx.planning.laneUsage(d);
    return usageLabel(u.load, u.budget);
  };
  const full = (d: string) => !ctx.planning.canAccept(d, task.id);

  async function move(date: string) {
    if (date < today) {
      error = "Past days are read-only. Pick today or later.";
      return;
    }
    if (full(date)) {
      error = `“${task.title}” doesn't fit on ${formatDate(date, "dddd D MMM")} (${usage(date)} planned). Pick another day.`;
      return;
    }
    await ctx.taskService.moveToLane(task.id, date);
    ctx.notify(`Moved to ${date === today ? "today" : formatDate(date, "dddd D MMM")}.`);
    close();
  }
</script>

<div class="jy-form">
  <div class="jy-move-days" role="group" aria-label="This week">
    {#each days as d (d)}
      <button type="button" class="jy-move-day" disabled={full(d)} onclick={() => move(d)}>
        <strong>{d === today ? "Today" : formatDate(d, "ddd")}</strong>
        <span>{formatDate(d, "D MMM")}</span>
        <span class="jy-muted">{usage(d)}</span>
      </button>
    {/each}
  </div>
  <form class="jy-field-row" onsubmit={(e) => (e.preventDefault(), other && move(other))}>
    <label class="jy-field">
      <span>Another day</span>
      <input type="date" min={today} bind:value={other} />
    </label>
    <button type="submit" class="jy-btn jy-align-end" disabled={!other}>Move</button>
  </form>
  {#if error}<p class="jy-error" role="alert">{error}</p>{/if}
</div>
