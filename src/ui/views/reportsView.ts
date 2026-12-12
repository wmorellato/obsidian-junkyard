import { ItemView, type ViewStateResult, type WorkspaceLeaf } from "obsidian";
import { mount, unmount } from "svelte";
import { get, writable } from "svelte/store";
import { formatQuery, parseQuery, presetQuery, type Query } from "../../domain/query";
import Reports from "../components/Reports.svelte";
import type { JunkyardContext } from "../context";

export const VIEW_REPORTS = "junkyard-reports";

/** Form-driven task queries. Its state is the query, so a workspace restores the last report. */
export class ReportsView extends ItemView {
  private readonly query = writable<Query>(presetQuery("finished-last-month"));
  private instance: ReturnType<typeof mount> | undefined;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly ctx: JunkyardContext,
  ) {
    super(leaf);
  }

  getViewType() {
    return VIEW_REPORTS;
  }
  getDisplayText() {
    return "Reports";
  }
  getIcon() {
    return "table";
  }

  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("jy-view");
    this.instance = mount(Reports, { target: this.contentEl, props: { ctx: this.ctx, query: this.query } });
  }

  async onClose() {
    if (this.instance) await unmount(this.instance);
  }

  async setState(state: unknown, result: ViewStateResult) {
    const text = (state as { query?: unknown } | null)?.query;
    if (typeof text === "string" && text.trim()) {
      const { errors: _, ...q } = parseQuery(text);
      this.query.set(q);
    }
    await super.setState(state, result);
  }

  getState(): Record<string, unknown> {
    return { query: formatQuery(get(this.query)) };
  }
}
