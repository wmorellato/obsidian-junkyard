<script lang="ts">
  import { get } from "svelte/store";
  import { planPull } from "../../domain/pull";
  import type { JunkyardContext } from "../context";
  import { allTags, formatDate, formatMinutes } from "../format";
  import TagPicker from "./TagPicker.svelte";

  let { ctx, date, presetTags = [], close }: { ctx: JunkyardContext; date: string; presetTags?: string[]; close: () => void } =
    $props();
  const all = get(ctx.tasks);
  const known = allTags(all.filter((t) => t.status === "junkyard" || t.status === "lane"));
  let tags = $state<string[]>([...presetTags]);

  const lane = ctx.taskService.laneTasks(date);
  const budget = ctx.planning.laneBudget(date);
  const timing = ctx.planning.timing();
  const plan = $derived(planPull(lane, all, tags, budget, timing));
  const limit = budget.kind === "minutes" ? `${formatMinutes(budget.capacity)} of work, Breaks included` : `${budget.max} tasks`;

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const r = await ctx.planning.pull(date, tags);
    const day = date === ctx.today() ? "today" : formatDate(date, "dddd D MMM");
    ctx.notify(`Pulled ${r.added} into ${day}${r.returned ? `; ${r.returned} went back to the Junkyard` : ""}.`);
    close();
  }
</script>

<form class="jy-form" onsubmit={submit}>
  <div class="jy-field">
    <span>Tasks must carry all of these tags</span>
    <TagPicker bind:selected={tags} {known} allowCreate={false} autofocus placeholder="Type a tag" label="Tags to pull" />
  </div>

  {#if tags.length}
    <ul class="jy-pull-preview">
      <li><strong>{plan.added.length}</strong> from the Junkyard, by deadline, priority and age</li>
      <li><strong>{plan.kept.length}</strong> already here stay (pinned or matching)</li>
      <li class:jy-warn={plan.returned.length > 0}><strong>{plan.returned.length}</strong> go back to the Junkyard</li>
      <li class="jy-muted">Lane holds {limit}</li>
    </ul>
    {#if plan.added.length}
      <ol class="jy-pull-list">
        {#each plan.added as t (t.id)}<li>{t.title}</li>{/each}
      </ol>
    {/if}
  {:else}
    <p class="jy-muted">Pick one or more tags to preview what the Pull will do.</p>
  {/if}

  <div class="jy-form-actions">
    <button type="button" class="jy-btn" onclick={close}>Cancel</button>
    <button type="submit" class="jy-btn mod-cta" disabled={!tags.length}>Pull</button>
  </div>
</form>
