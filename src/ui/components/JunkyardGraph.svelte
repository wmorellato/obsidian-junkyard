<script lang="ts">
  import { forceCollide, forceX, forceY } from "d3-force-3d";
  import ForceGraph from "force-graph";
  import { onMount } from "svelte";
  import type { Priority, Task } from "../../domain/task";
  import { buildGraph, matchesSelection, type GraphLink, type GraphNode } from "../graphModel";

  let {
    tasks,
    selectedTags = $bindable([]),
    selectedTasks = $bindable([]),
    search,
    tagColor,
    taskColor,
    priorityColors = null,
    linkOpacity,
    onopen,
  }: {
    tasks: Task[];
    selectedTags: string[];
    selectedTasks: string[];
    search: string;
    tagColor: string;
    taskColor: string;
    /** When set, each task ring takes its Priority's colour. */
    priorityColors?: Record<Priority, string> | null;
    linkOpacity: number;
    onopen: (task: Task) => void;
  } = $props();

  let host: HTMLDivElement;
  let graph: ForceGraph<GraphNode, GraphLink> | undefined;
  let known = new Map<string, GraphNode>();
  let fitted = false;
  let box = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  let theme = { text: "#222", muted: "#777", faint: "#aaa", accent: "#7b6cd9", bg: "#fff", font: "sans-serif", node: "#999" };

  const tagOf = (n: GraphNode) => n.label.slice(1);

  function readTheme() {
    const css = getComputedStyle(host);
    const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    theme = {
      text: v("--text-normal", theme.text),
      muted: v("--text-muted", theme.muted),
      faint: v("--text-faint", theme.faint),
      accent: v("--interactive-accent", theme.accent),
      bg: v("--background-primary", theme.bg),
      font: v("--font-interface", theme.font),
      // Obsidian's own graph view colours, so the Junkyard reads as part of the app.
      node: v("--graph-node", theme.muted),
    };
    graph?.backgroundColor(theme.bg);
  }

  function radius(n: GraphNode) {
    return n.kind === "tag" ? 5 + Math.sqrt(n.weight) * 2.2 : 3.5;
  }

  function isDimmed(n: GraphNode): boolean {
    const q = search.trim().toLowerCase();
    if (n.kind === "tag") return selectedTags.length > 0 && !selectedTags.includes(tagOf(n)) && !q;
    if (!matchesSelection(n.task!, selectedTags)) return true;
    return q !== "" && !n.label.toLowerCase().includes(q);
  }

  function draw(n: GraphNode, ctx: CanvasRenderingContext2D, scale: number) {
    const r = radius(n);
    const dim = isDimmed(n);
    const selected = n.kind === "tag" ? selectedTags.includes(tagOf(n)) : selectedTasks.includes(n.task!.id);
    ctx.globalAlpha = dim ? 0.18 : 1;

    ctx.beginPath();
    ctx.arc(n.x!, n.y!, r, 0, 2 * Math.PI);
    if (n.kind === "tag") {
      // Tags are solid hubs; tasks are rings, so the two kinds read apart at a glance.
      ctx.fillStyle = selected ? theme.accent : tagColor || theme.muted;
      ctx.fill();
    } else {
      ctx.fillStyle = selected ? theme.accent : theme.bg;
      ctx.fill();
      ctx.lineWidth = 1.5 / Math.max(scale, 0.6);
      ctx.strokeStyle = selected ? theme.accent : priorityColors?.[n.task!.priority] || taskColor || theme.node;
      ctx.stroke();
    }
    if (selected) {
      ctx.lineWidth = 2 / scale;
      ctx.strokeStyle = theme.text;
      ctx.stroke();
    }

    // Tag labels always show; task labels appear once zoomed in enough to read them.
    const showLabel = n.kind === "tag" || scale > 1.1 || selected;
    if (showLabel) {
      const size = (n.kind === "tag" ? 13 : 11) / scale;
      ctx.font = `${n.kind === "tag" ? 600 : 400} ${size}px ${theme.font}`;
      ctx.textBaseline = "middle";
      // A halo in the background colour keeps labels readable where nodes and lines cross.
      ctx.lineJoin = "round";
      ctx.lineWidth = 3 / scale;
      ctx.strokeStyle = theme.bg;
      const [x, y] = n.kind === "tag" ? [n.x!, n.y! + r + size * 0.9] : [n.x! + r + 4 / scale, n.y!];
      ctx.textAlign = n.kind === "tag" ? "center" : "left";
      ctx.strokeText(n.label, x, y);
      ctx.fillStyle = n.kind === "tag" || selected ? theme.text : theme.muted;
      ctx.fillText(n.label, x, y);
    }
    ctx.globalAlpha = 1;
  }

  function toggle<T>(list: T[], item: T): T[] {
    return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  }

  onMount(() => {
    readTheme();
    const g = new ForceGraph<GraphNode, GraphLink>(host)
      .backgroundColor(theme.bg)
      .nodeId("id")
      .nodeRelSize(1)
      .nodeVal((n) => radius(n) ** 2)
      .nodeCanvasObject(draw)
      .nodePointerAreaPaint((n, color, ctx) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x!, n.y!, radius(n) + 3, 0, 2 * Math.PI);
        ctx.fill();
      })
      .linkColor(() => withAlpha(theme.faint, linkOpacity))
      .linkWidth(1)
      .autoPauseRedraw(false)
      .cooldownTime(4000)
      .onEngineStop(() => {
        // Frame the settled layout once, after the first data has had time to spread out.
        if (!fitted && g.graphData().nodes.length) {
          fitted = true;
          g.zoomToFit(400, 60);
        }
      })
      .onNodeClick((n, e) => {
        if (n.kind === "tag") selectedTags = toggle(selectedTags, tagOf(n));
        else if (e.detail >= 2) onopen(n.task!);
        else selectedTasks = toggle(selectedTasks, n.task!.id);
      })
      .onBackgroundClick(() => {
        selectedTags = [];
        selectedTasks = [];
      })
      .onRenderFramePost((ctx) => {
        ctx.globalAlpha = 1;
      });
    // Repulsion only reaches nearby nodes, and a gentle pull to the centre keeps clusters that share
    // no tags from drifting apart, which left the graph mostly empty space once zoomed to fit.
    g.d3Force("charge")?.strength?.(-90)?.distanceMax?.(260);
    g.d3Force("x", forceX(0).strength(0.06));
    g.d3Force("y", forceY(0).strength(0.06));
    g.d3Force("link")?.distance?.(46);
    // Keep hubs (and their labels) from piling on top of each other.
    g.d3Force("collide", forceCollide<GraphNode>((n) => radius(n) + (n.kind === "tag" ? 18 : 6)));
    graph = g;

    const resize = new ResizeObserver(() => g.width(host.clientWidth).height(host.clientHeight));
    resize.observe(host);
    const themeObserver = new MutationObserver(readTheme);
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    const stop = $effect.root(() => {
      $effect(() => {
        const data = buildGraph(tasks, known);
        known = data.byId;
        g.graphData({ nodes: data.nodes, links: data.links });
        if (!fitted && data.nodes.length) setTimeout(() => !fitted && g.zoomToFit(400, 60), 600);
      });
    });

    return () => {
      stop();
      resize.disconnect();
      themeObserver.disconnect();
      g._destructor();
    };
  });

  // Keep link colour in step with the dimming state.
  $effect(() => {
    void selectedTags;
    void search;
    graph?.linkColor(() => withAlpha(theme.faint, linkOpacity));
  });

  /** Canvas can't resolve every CSS colour syntax, so normalise through a 1×1 canvas first. */
  const probe = document.createElement("canvas").getContext("2d")!;
  function withAlpha(color: string, alpha: number) {
    probe.fillStyle = "#000";
    probe.fillStyle = color;
    const hex = String(probe.fillStyle);
    if (!hex.startsWith("#") || hex.length !== 7) return color;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Shift + drag draws a selection box over tags and tasks.
  function onPointerDown(e: PointerEvent) {
    if (!e.shiftKey || !graph) return;
    e.stopPropagation();
    e.preventDefault();
    const r = host.getBoundingClientRect();
    box = { x0: e.clientX - r.left, y0: e.clientY - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top };
    host.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: PointerEvent) {
    if (!box) return;
    e.stopPropagation();
    const r = host.getBoundingClientRect();
    box = { ...box, x1: e.clientX - r.left, y1: e.clientY - r.top };
  }
  function onPointerUp(e: PointerEvent) {
    if (!box || !graph) return;
    e.stopPropagation();
    const [xa, xb] = [Math.min(box.x0, box.x1), Math.max(box.x0, box.x1)];
    const [ya, yb] = [Math.min(box.y0, box.y1), Math.max(box.y0, box.y1)];
    const inside = graph.graphData().nodes.filter((n) => {
      const p = graph!.graph2ScreenCoords(n.x ?? 0, n.y ?? 0);
      return p.x >= xa && p.x <= xb && p.y >= ya && p.y <= yb;
    });
    const tags = inside.filter((n) => n.kind === "tag").map(tagOf);
    const ts = inside.filter((n) => n.kind === "task").map((n) => n.task!.id);
    selectedTags = [...new Set([...selectedTags, ...tags])];
    selectedTasks = [...new Set([...selectedTasks, ...ts])];
    box = null;
  }
</script>

<div
  class="jy-graph"
  bind:this={host}
  onpointerdowncapture={onPointerDown}
  onpointermovecapture={onPointerMove}
  onpointerupcapture={onPointerUp}
  role="img"
  aria-label="Graph of open tasks clustered by tag. Use the tag list to select tags with the keyboard."
>
  {#if box}
    <div
      class="jy-graph-box"
      style:left="{Math.min(box.x0, box.x1)}px"
      style:top="{Math.min(box.y0, box.y1)}px"
      style:width="{Math.abs(box.x1 - box.x0)}px"
      style:height="{Math.abs(box.y1 - box.y0)}px"
    ></div>
  {/if}
</div>
