import type { WorkspaceLeaf } from "obsidian";
import type { JunkyardContext } from "../context";
import Timeline from "../components/Timeline.svelte";
import { SvelteView } from "./svelteView";

export const VIEW_TIMELINE = "junkyard-timeline";

export class TimelineView extends SvelteView {
  constructor(leaf: WorkspaceLeaf, ctx: JunkyardContext) {
    super(leaf, ctx, Timeline);
  }
  getViewType() {
    return VIEW_TIMELINE;
  }
  getDisplayText() {
    return "Timeline";
  }
  getIcon() {
    return "calendar-clock";
  }

  async onOpen() {
    await super.onOpen();
    // Follow the day picked in the Lanes (e.g. in the planner layout).
    this.register(this.ctx.focusDate.subscribe((d) => d && this.date.set(d)));
  }
}
