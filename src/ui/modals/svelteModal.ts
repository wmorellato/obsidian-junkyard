import { type App, Modal } from "obsidian";
import { mount, unmount, type Component } from "svelte";

/** An Obsidian modal whose content is a Svelte component. The component receives `close`. */
export class SvelteModal<P extends Record<string, unknown>> extends Modal {
  private instance: ReturnType<typeof mount> | undefined;

  constructor(
    app: App,
    private readonly title: string,
    private readonly component: Component<P & { close: () => void }>,
    private readonly props: P,
  ) {
    super(app);
  }

  onOpen() {
    this.titleEl.setText(this.title);
    this.modalEl.addClass("jy-modal");
    this.instance = mount(this.component, {
      target: this.contentEl,
      props: { ...this.props, close: () => this.close() },
    });
  }

  onClose() {
    if (this.instance) void unmount(this.instance);
    this.contentEl.empty();
  }
}
