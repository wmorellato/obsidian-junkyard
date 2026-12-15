<script lang="ts">
  import { parseQuery, runQuery } from "../../domain/query";
  import type { JunkyardContext } from "../context";
  import { formatDate } from "../format";
  import Icon from "./Icon.svelte";
  import QueryResults from "./QueryResults.svelte";

  /** Live table for a ```junkyard``` block inside a note. Re-renders as tasks change. */
  let { ctx, source }: { ctx: JunkyardContext; source: string } = $props();
  const { tasks, settings, todayDate } = ctx;

  const query = $derived(parseQuery(source));
  const result = $derived(runQuery($tasks, query, $todayDate, $settings.weekStart));
  const fmt = (iso: string) => formatDate(iso, $settings.reportDateFormat);
</script>

<div class="jy-query-block">
  {#if query.errors}
    <p class="jy-error" role="alert">
      Junkyard query: {query.errors.join("; ")}. See the Reports docs for the options.
    </p>
  {/if}
  <QueryResults {result} dateFormat={fmt} onopen={(t) => ctx.openNote(t)} />
  <footer class="jy-query-footer">
    <span>{result.total} task{result.total === 1 ? "" : "s"} · Junkyard</span>
    <button type="button" class="jy-cell-link" onclick={() => ctx.openReports(source)}>
      <Icon name="sliders-horizontal" /> Open in Reports
    </button>
  </footer>
</div>
