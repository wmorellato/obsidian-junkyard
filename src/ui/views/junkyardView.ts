import type { WorkspaceLeaf } from "obsidian";
import type { JunkyardContext } from "../context";
import Junkyard from "../components/Junkyard.svelte";
import { SvelteView } from "./svelteView";

export const VIEW_JUNKYARD = "junkyard-graph";

export class JunkyardView extends SvelteView {
  constructor(leaf: WorkspaceLeaf, ctx: JunkyardContext) {
    super(leaf, ctx, Junkyard);
  }
  getViewType() {
    return VIEW_JUNKYARD;
  }
  getDisplayText() {
    return "Junkyard";
  }
  getIcon() {
    return "recycle";
  }
}
