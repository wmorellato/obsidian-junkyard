<script lang="ts">
  import { icon } from "../actions";
  let { name, label = undefined }: { name: string; label?: string } = $props();
</script>

<span class="jy-icon" use:icon={name} aria-label={label} aria-hidden={label ? undefined : "true"}></span>
