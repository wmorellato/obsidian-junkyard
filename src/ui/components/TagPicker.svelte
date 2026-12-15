<script lang="ts" module>
  let instances = 0;
</script>

<script lang="ts">
  import { normalizeTag } from "../../domain/task";

  let {
    selected = $bindable([]),
    known,
    placeholder = "Add tags…",
    allowCreate = true,
    autofocus = false,
    label,
    onchange,
  }: {
    selected: string[];
    known: string[];
    placeholder?: string;
    allowCreate?: boolean;
    autofocus?: boolean;
    /** Accessible name when there is no visible label. */
    label?: string;
    /** Called with the new list whenever tags are added or removed (for one-way use). */
    onchange?: (tags: string[]) => void;
  } = $props();

  function commit(next: string[]) {
    selected = next;
    onchange?.(next);
  }

  const id = `jy-tags-${++instances}`;
  let query = $state("");
  let active = $state(0);
  let open = $state(false);
  /** The user moved through the list with the arrow keys, so Enter picks the highlighted option. */
  let navigated = $state(false);
  let input: HTMLInputElement;
  let field: HTMLDivElement;
  let menuPos = $state({ top: 0, left: 0, width: 0 });

  const q = $derived(normalizeTag(query));
  const suggestions = $derived(known.filter((t) => !selected.includes(t) && (q === "" || t.includes(q))).slice(0, 8));
  const canCreate = $derived(allowCreate && q !== "" && !known.includes(q) && !selected.includes(q));
  const options = $derived(canCreate ? [...suggestions, q] : suggestions);
  const showMenu = $derived(open && options.length > 0);

  $effect(() => {
    if (autofocus) input?.focus();
  });

  // The menu is fixed-positioned so a dialog's scrolling body can't clip it.
  function place() {
    const r = field.getBoundingClientRect();
    menuPos = { top: r.bottom + 4, left: r.left, width: r.width };
  }
  $effect(() => {
    if (!showMenu) return;
    place();
    const update = () => place();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  });

  function openMenu() {
    open = true;
    active = 0;
  }

  function closeMenu() {
    open = false;
    navigated = false;
  }

  /** Closes the suggestion list if it is showing. Returns whether it was, so a dialog's Escape can stop there. */
  export function dismiss(): boolean {
    if (!showMenu) return false;
    closeMenu();
    return true;
  }

  function add(tag: string) {
    const t = normalizeTag(tag);
    if (t && !selected.includes(t)) commit([...selected, t]);
    query = "";
    active = 0;
    navigated = false;
  }

  function remove(tag: string) {
    commit(selected.filter((t) => t !== tag));
    input.focus();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) return openMenu();
      active = Math.min(active + 1, options.length - 1);
      navigated = true;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      active = Math.max(active - 1, 0);
      navigated = true;
    } else if (e.key === "Enter") {
      // Enter with nothing typed and nothing highlighted belongs to the form (confirm / submit).
      const pick = options[active];
      if (showMenu && pick && (query || navigated)) {
        e.preventDefault();
        add(pick);
      } else if (query) {
        e.preventDefault();
      } else {
        closeMenu();
      }
    } else if ((e.key === "," || e.key === "Tab") && query && options[active]) {
      e.preventDefault();
      add(options[active]!);
    } else if (e.key === "Backspace" && query === "" && selected.length) {
      commit(selected.slice(0, -1));
    } else if (e.key === "Escape" && showMenu) {
      e.stopPropagation();
      e.preventDefault();
      closeMenu();
    }
  }
</script>

<div class="jy-tagpicker">
  <div class="jy-tagpicker-field" bind:this={field}>
    {#each selected as tag (tag)}
      <span class="jy-tag is-removable">
        #{tag}
        <button type="button" class="jy-tag-x" aria-label={`Remove #${tag}`} onclick={() => remove(tag)}>×</button>
      </span>
    {/each}
    <input
      bind:this={input}
      bind:value={query}
      {placeholder}
      aria-label={label}
      onblur={() => setTimeout(closeMenu, 120)}
      oninput={openMenu}
      onkeydown={onKey}
      role="combobox"
      aria-expanded={showMenu}
      aria-controls={`${id}-list`}
      aria-autocomplete="list"
      aria-activedescendant={showMenu ? `${id}-opt-${active}` : undefined}
    />
  </div>
  {#if showMenu}
    <ul
      class="jy-tagpicker-menu"
      id={`${id}-list`}
      role="listbox"
      style:top="{menuPos.top}px"
      style:left="{menuPos.left}px"
      style:width="{menuPos.width}px"
    >
      {#each options as opt, i (opt)}
        <li
          id={`${id}-opt-${i}`}
          role="option"
          aria-selected={i === active}
          class:is-active={i === active}
          onmousedown={(e) => (e.preventDefault(), add(opt))}
          onmouseenter={() => (active = i)}
        >
          {#if canCreate && i === options.length - 1}
            <span class="jy-muted">Create</span> #{opt}
          {:else}
            #{opt}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>
