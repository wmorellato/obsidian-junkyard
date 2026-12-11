import { writable } from "svelte/store";
import type { Task } from "../domain/task";

/** The Task being dragged, shared by every drop target (Lanes, Junkyard drawer, Timeline). */
export const dragState = writable<{ taskId: string } | null>(null);

if (typeof window !== "undefined") {
  window.addEventListener("dragend", () => dragState.set(null), true);
}

/** Starts dragging a Task card. */
export function beginDrag(e: DragEvent, task: Task): void {
  dragState.set({ taskId: task.id });
  if (!e.dataTransfer) return;
  e.dataTransfer.setData("text/plain", task.title);
  e.dataTransfer.effectAllowed = "move";
}
