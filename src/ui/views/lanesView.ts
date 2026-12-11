import type { WorkspaceLeaf } from "obsidian";
import type { JunkyardContext } from "../context";
import Lanes from "../components/Lanes.svelte";
import { SvelteView } from "./svelteView";

export const VIEW_LANES = "junkyard-lanes";

export class LanesView extends SvelteView {
  constructor(leaf: WorkspaceLeaf, ctx: JunkyardContext) {
    super(leaf, ctx, Lanes);
  }
  getViewType() {
    return VIEW_LANES;
  }
  getDisplayText() {
    return "Lanes";
  }
  getIcon() {
    return "columns-3";
  }
}
