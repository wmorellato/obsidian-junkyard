<script lang="ts">
  import { get } from "svelte/store";
  import { PRIORITIES, type Priority, type Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { allTags } from "../format";
  import TagPicker from "./TagPicker.svelte";

  let { ctx, task, presetTags = [], close }: { ctx: JunkyardContext; task?: Task; presetTags?: string[]; close: () => void } =
    $props();
  const settings = get(ctx.settings);
  const known = allTags(get(ctx.tasks));

  let title = $state(task?.title ?? "");
  let tags = $state<string[]>(task?.tags ?? [...presetTags]);
  let deadline = $state(task?.deadline ?? "");
  let priority = $state<Priority>(task?.priority ?? settings.defaultPriority);
  let duration = $state<number | "">(task?.duration ?? "");
  let description = $state(task?.description ?? "");
  let error = $state("");
  let saving = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!title.trim()) {
      error = "Give the task a title.";
      return;
    }
    saving = true;
    const fields = {
      title: title.trim(),
      tags,
      deadline: deadline || undefined,
      priority,
      duration: duration === "" ? undefined : Number(duration),
      description,
    };
    try {
      if (task) await ctx.taskService.edit(task.id, fields);
      else await ctx.taskService.create(fields);
      close();
    } catch (err) {
      error = `Couldn't save: ${(err as Error).message}`;
      saving = false;
    }
  }
</script>

<form class="jy-form" onsubmit={submit}>
  <label class="jy-field">
    <span>Title</span>
    <!-- svelte-ignore a11y_autofocus -->
    <input type="text" bind:value={title} autofocus placeholder="What needs doing?" aria-invalid={!!error && !title.trim()} />
  </label>

  <div class="jy-field">
    <span>Tags</span>
    <TagPicker bind:selected={tags} {known} placeholder="Type to search or create a tag" label="Tags" />
  </div>

  <div class="jy-field-row">
    <label class="jy-field">
      <span>Deadline</span>
      <input type="date" bind:value={deadline} />
    </label>
    <label class="jy-field">
      <span>Duration <small class="jy-muted">min · default {settings.defaultDuration}</small></span>
      <input type="number" min="5" step="5" bind:value={duration} placeholder={String(settings.defaultDuration)} />
    </label>
  </div>

  <div class="jy-field">
    <span id="jy-priority-label">Priority</span>
    <div class="jy-segmented" role="radiogroup" aria-labelledby="jy-priority-label">
      {#each PRIORITIES as p (p)}
        <button
          type="button"
          role="radio"
          aria-checked={priority === p}
          class:is-active={priority === p}
          style:--jy-priority-color={settings.priorityColors[p]}
          onclick={() => (priority = p)}
        >
          <span class="jy-priority-dot"></span>P{p}
        </button>
      {/each}
    </div>
  </div>

  <label class="jy-field">
    <span>Description</span>
    <textarea rows="4" bind:value={description} placeholder="Markdown. This becomes the body of the task's note."></textarea>
  </label>

  {#if error}<p class="jy-error" role="alert">{error}</p>{/if}

  <div class="jy-form-actions">
    <button type="button" class="jy-btn" onclick={close}>Cancel</button>
    <button type="submit" class="jy-btn mod-cta" disabled={saving}>{task ? "Save" : "Create task"}</button>
  </div>
</form>
