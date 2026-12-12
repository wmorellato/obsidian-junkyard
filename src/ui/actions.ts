import { setIcon } from "obsidian";

/** `use:icon={"name"}` renders a Lucide icon through Obsidian. */
export function icon(node: HTMLElement, name: string) {
  setIcon(node, name);
  return {
    update(next: string) {
      node.empty();
      setIcon(node, next);
    },
  };
}
