import { ItemView, type ViewStateResult, type WorkspaceLeaf } from "obsidian";
import { mount, unmount, type Component } from "svelte";
import { writable, type Writable } from "svelte/store";
import type { JunkyardContext } from "../context";

export interface ViewProps {
  ctx: JunkyardContext;
  /** Date the view is focused on, when it has one. */
  date: Writable<string>;
}

/** An Obsidian view that hosts one Svelte component. */
export abstract class SvelteView extends ItemView {
  protected readonly date: Writable<string>;
  private instance: ReturnType<typeof mount> | undefined;
  private current: string;

  constructor(
    leaf: WorkspaceLeaf,
    protected readonly ctx: JunkyardContext,
    private readonly component: Component<ViewProps>,
  ) {
    super(leaf);
    this.current = ctx.today();
    this.date = writable(this.current);
    this.date.subscribe((d) => (this.current = d));
  }

  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("jy-view");
    this.instance = mount(this.component, { target: this.contentEl, props: { ctx: this.ctx, date: this.date } });
    // A view left on today moves on to the new day when the date rolls over.
    let today = this.ctx.today();
    this.register(
      this.ctx.todayDate.subscribe((next) => {
        if (next !== today && this.current === today) this.date.set(next);
        today = next;
      }),
    );
  }

  async onClose() {
    if (this.instance) await unmount(this.instance);
    this.instance = undefined;
  }

  async setState(state: unknown, result: ViewStateResult) {
    const date = (state as { date?: unknown } | null)?.date;
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) this.date.set(date);
    await super.setState(state, result);
  }

  getState(): Record<string, unknown> {
    return { date: this.current };
  }
}
