import { type App, Modal, Scope } from "obsidian";
import { mount, unmount, type Component } from "svelte";

/**
 * What a modal's component may export. `onEscape` runs before the modal closes on Escape:
 * return `true` when it handled the key (closed a popup, asked to confirm), so the modal stays open.
 */
export interface ModalExports {
  onEscape?: () => boolean;
}

/** An Obsidian modal whose content is a Svelte component. The component receives `close`. */
export class SvelteModal<P extends Record<string, unknown>> extends Modal {
  private instance: (ReturnType<typeof mount> & ModalExports) | undefined;

  constructor(
    app: App,
    private readonly title: string,
    private readonly component: Component<P & { close: () => void }>,
    private readonly props: P,
  ) {
    super(app);
    // Obsidian's own Escape handler closes the modal before the focused input sees the key,
    // so the modal gets a scope of its own that asks the component first.
    this.scope = new Scope();
    this.scope.register([], "Escape", (evt) => {
      evt.preventDefault();
      if (!this.instance?.onEscape?.()) this.close();
      return false;
    });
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
