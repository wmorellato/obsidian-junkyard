import type { App } from "obsidian";
import type { Task } from "../../domain/task";
import MoveForm from "../components/MoveForm.svelte";
import type { JunkyardContext } from "../context";
import { SvelteModal } from "./svelteModal";

/** Keyboard-friendly alternative to dragging a card into a Lane. */
export class MoveModal extends SvelteModal<{ ctx: JunkyardContext; task: Task }> {
  constructor(app: App, ctx: JunkyardContext, task: Task) {
    super(app, `Move “${task.title}”`, MoveForm, { ctx, task });
  }
}
