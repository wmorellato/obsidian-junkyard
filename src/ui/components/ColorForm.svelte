<script lang="ts">
  import { get } from "svelte/store";
  import { weekdayOf, WEEKDAY_NAMES } from "../../domain/dates";
  import type { JunkyardContext } from "../context";
  import { colorName } from "../format";

  let { ctx, date, close }: { ctx: JunkyardContext; date: string; close: () => void } = $props();
  const s = get(ctx.settings);
  const weekday = weekdayOf(date);
  let color = $state(s.laneColorOverrides[date] ?? s.laneColors[weekday]);

  async function save(scope: "lane" | "weekday") {
    if (scope === "lane") await ctx.updateSettings({ laneColorOverrides: { ...s.laneColorOverrides, [date]: color } });
    else {
      const { [date]: _, ...rest } = s.laneColorOverrides;
      await ctx.updateSettings({ laneColors: { ...s.laneColors, [weekday]: color }, laneColorOverrides: rest });
    }
    close();
  }

  async function reset() {
    const { [date]: _, ...rest } = s.laneColorOverrides;
    await ctx.updateSettings({ laneColorOverrides: rest });
    close();
  }
</script>

<div class="jy-form">
  <div class="jy-swatches" role="radiogroup" aria-label="Palette">
    {#each s.palette as c (c)}
      <button
        type="button"
        role="radio"
        aria-checked={color === c}
        aria-label={colorName(c)}
        title={colorName(c)}
        class="jy-swatch"
        class:is-active={color === c}
        style:background={c}
        onclick={() => (color = c)}
      ></button>
    {/each}
    <label class="jy-swatch is-custom" title="Custom colour">
      <input type="color" bind:value={color} aria-label="Custom colour" />
    </label>
  </div>

  <div class="jy-form-actions">
    {#if s.laneColorOverrides[date]}<button type="button" class="jy-btn" onclick={reset}>Use weekday colour</button>{/if}
    <button type="button" class="jy-btn" onclick={() => save("weekday")}>Every {WEEKDAY_NAMES[weekday]}</button>
    <button type="button" class="jy-btn mod-cta" onclick={() => save("lane")}>This day only</button>
  </div>
</div>
