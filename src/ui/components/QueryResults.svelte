<script lang="ts">
  import { cellText, COLUMN_LABELS, groupLabel, type QueryResult } from "../../domain/query";
  import type { Task } from "../../domain/task";

  let {
    result,
    dateFormat,
    onopen,
  }: { result: QueryResult; dateFormat: (iso: string) => string; onopen: (t: Task) => void } = $props();

  const f = $derived({ dateFormat });
  const cols = $derived(result.query.columns);
</script>

{#if result.total === 0}
  <p class="jy-empty">No tasks match. Try a wider range or fewer tags.</p>
{:else}
  <div class="jy-results">
    {#each result.groups as group (group.key)}
      <section class="jy-results-group">
        {#if result.query.groupBy !== "none"}
          <h4 class="jy-results-heading">
            {groupLabel(group.key, result.query.groupBy, f)}
            <span class="jy-muted">{group.rows.length}</span>
          </h4>
        {/if}
        <table class="jy-table">
          <thead>
            <tr>{#each cols as c (c)}<th scope="col" class={`is-${c}`}>{COLUMN_LABELS[c]}</th>{/each}</tr>
          </thead>
          <tbody>
            {#each group.rows as t (t.id)}
              <tr>
                {#each cols as c (c)}
                  <td class={`is-${c}`}>
                    {#if c === "title"}
                      <button type="button" class="jy-cell-link" onclick={() => onopen(t)}>{t.title}</button>
                    {:else}
                      {cellText(t, c, f)}
                    {/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/each}
  </div>
{/if}
