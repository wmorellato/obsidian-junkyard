import type { App } from "obsidian";
import type { Readable } from "svelte/store";
import type { PlanningService } from "../app/planningService";
import type { TaskService } from "../app/taskService";
import type { TimelineService } from "../app/timelineService";
import type { IsoDate, Task } from "../domain/task";
import type { JunkyardSettings } from "../settings/settings";

/** Everything a view needs, handed down from the plugin. Views never reach into the plugin directly. */
export interface JunkyardContext {
  app: App;
  tasks: Readable<Task[]>;
  settings: Readable<JunkyardSettings>;
  taskService: TaskService;
  planning: PlanningService;
  timeline: TimelineService;
  today(): IsoDate;
  updateSettings(patch: Partial<JunkyardSettings>): Promise<void>;
  openNote(task: Task): void;
  newTask(defaults?: { tags?: string[] }): void;
  editTask(task: Task): void;
  pullDialog(date: IsoDate, presetTags?: string[]): void;
  colorDialog(date: IsoDate): void;
  openTimeline(date: IsoDate): void;
  openLanes(date?: IsoDate): void;
  moveDialog(task: Task): void;
  /** Shows a notice; with `undo`, the notice carries an Undo button. */
  notify(message: string, undo?: () => void | Promise<void>): void;
}
