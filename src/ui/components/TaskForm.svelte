<script lang="ts">
  import { get } from "svelte/store";
  import { PRIORITIES, type Priority, type Task } from "../../domain/task";
  import type { JunkyardContext } from "../context";
  import { allTags } from "../format";
  import Icon from "./Icon.svelte";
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
  let issue = $state(task?.issue ?? "");
  let agentic = $state(task?.agentic ?? false);
  let error = $state("");
  let saving = $state(false);
  let fetching = $state(false);
  /** The GitHub field stays folded away unless the task already links an issue. */
  let issueOpen = $state(!!task?.issue);
  let issueInput: HTMLInputElement | undefined = $state();
  let tagPicker: { dismiss(): boolean } | undefined = $state();
  let confirmingDiscard = $state(false);
  let discardBtn: HTMLButtonElement | undefined = $state();

  const snapshot = () => JSON.stringify([title, tags, deadline, priority, duration, description, issue, agentic]);
  const initial = snapshot();
  const dirty = () => snapshot() !== initial;

  function toggleIssue() {
    issueOpen = !issueOpen;
    if (issueOpen) queueMicrotask(() => issueInput?.focus());
  }

  /**
   * Escape, innermost first: close the tag list, then back out of the discard prompt,
   * then ask before throwing away edits. Returns true when the dialog should stay open.
   */
  export function onEscape(): boolean {
    if (tagPicker?.dismiss()) return true;
    if (confirmingDiscard) {
      confirmingDiscard = false;
      return true;
    }
    if (dirty()) {
      confirmingDiscard = true;
      queueMicrotask(() => discardBtn?.focus());
      return true;
    }
    return false;
  }

  /** Fills the form from a GitHub issue. Only empty fields are filled; labels join the chosen tags. */
  async function fillFromIssue(link = issue) {
    if (!link.trim() || fetching) return;
    fetching = true;
    error = "";
    try {
      const f = await ctx.issues.fetch(link);
      issue = f.url;
      if (!title.trim()) title = f.title;
      if (!description.trim()) description = f.description;
      tags = [...new Set([...tags, ...f.tags])];
    } catch (err) {
      error = (err as Error).message;
    } finally {
      fetching = false;
    }
  }

  function onIssuePaste(e: ClipboardEvent) {
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!text.trim()) return;
    e.preventDefault();
    issue = text.trim();
    void fillFromIssue(issue);
  }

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
      issue: issue.trim() || undefined,
      agentic: agentic || undefined,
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
  <div class="jy-field jy-collapsible" class:is-open={issueOpen}>
    <button type="button" class="jy-disclosure" aria-expanded={issueOpen} aria-controls="jy-issue-row" onclick={toggleIssue}>
      <Icon name="chevron-right" />
      <span>GitHub issue</span> <small class="jy-muted">optional · paste a link to fill the form</small>
    </button>
    {#if issueOpen}
    <div class="jy-input-row" id="jy-issue-row">
      <input
        id="jy-issue"
        aria-label="GitHub issue link"
        bind:this={issueInput}
        type="text"
        bind:value={issue}
        onpaste={onIssuePaste}
        onkeydown={(e) => {
          if (e.key === "Enter") (e.preventDefault(), void fillFromIssue());
        }}
        placeholder="https://github.com/owner/repo/issues/12"
        spellcheck="false"
        autocomplete="off"
      />
      <button type="button" class="jy-btn" onclick={() => fillFromIssue()} disabled={!issue.trim() || fetching} aria-busy={fetching}>
        <Icon name={fetching ? "loader" : "download"} /> {fetching ? "Filling…" : "Fill"}
      </button>
    </div>
    {/if}
  </div>

  <label class="jy-field">
    <span>Title</span>
    <!-- svelte-ignore a11y_autofocus -->
    <input type="text" bind:value={title} autofocus placeholder="What needs doing?" aria-invalid={!!error && !title.trim()} />
  </label>

  <div class="jy-field">
    <span>Tags</span>
    <TagPicker bind:this={tagPicker} bind:selected={tags} {known} placeholder="Type to search or create a tag" label="Tags" />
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

  <label class="jy-toggle-field" style:--jy-agentic-color={settings.agenticColor}>
    <input type="checkbox" bind:checked={agentic} />
    <span class="jy-toggle-text">
      <span class="jy-toggle-title"><Icon name="bot" /> Agentic</span>
      <small class="jy-muted">Runs on its own while you supervise. Overlaps other work and doesn't use up the Lane.</small>
    </span>
  </label>

  <label class="jy-field">
    <span>Description</span>
    <textarea rows="4" bind:value={description} placeholder="Markdown. This becomes the body of the task's note."></textarea>
  </label>

  {#if error}<p class="jy-error" role="alert">{error}</p>{/if}

  {#if confirmingDiscard}
    <div class="jy-form-actions jy-confirm" role="alertdialog" aria-labelledby="jy-discard-label">
      <span id="jy-discard-label" class="jy-confirm-text">Discard your changes?</span>
      <button type="button" class="jy-btn" onclick={() => (confirmingDiscard = false)}>Keep editing</button>
      <button type="button" class="jy-btn mod-warning" bind:this={discardBtn} onclick={close}>Discard</button>
    </div>
  {:else}
    <div class="jy-form-actions">
      <button type="button" class="jy-btn" onclick={close}>Cancel</button>
      <button type="submit" class="jy-btn mod-cta" disabled={saving}>{task ? "Save" : "Create task"}</button>
    </div>
  {/if}
</form>
