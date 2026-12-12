import type { App } from "obsidian";
import type { Task } from "../../domain/task";
import TaskForm from "../components/TaskForm.svelte";
import type { JunkyardContext } from "../context";
import { SvelteModal } from "./svelteModal";

export class TaskModal extends SvelteModal<{ ctx: JunkyardContext; task?: Task; presetTags?: string[] }> {
  constructor(app: App, ctx: JunkyardContext, task?: Task, presetTags?: string[]) {
    super(app, task ? "Edit task" : "New task", TaskForm, { ctx, task, presetTags });
  }
}
