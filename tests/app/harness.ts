import { HistoryRecorder } from "../../src/app/history";
import { MemoryHistoryLog, MemoryTaskRepository } from "../../src/app/memoryRepository";
import { PlanningService } from "../../src/app/planningService";
import { TaskService } from "../../src/app/taskService";
import { TimelineService } from "../../src/app/timelineService";
import type { Task } from "../../src/domain/task";
import { DEFAULT_SETTINGS, type JunkyardSettings } from "../../src/settings/settings";

export function harness(tasks: Task[] = [], overrides: Partial<JunkyardSettings> = {}) {
  const repo = new MemoryTaskRepository(tasks);
  const log = new MemoryHistoryLog();
  const clock = { now: () => new Date("2026-01-12T08:00:00Z") };
  const history = new HistoryRecorder(log, clock);
  const settings = { ...DEFAULT_SETTINGS, ...overrides };
  const filled = new Set<string>();
  const ledger = { wasFilled: (d: string) => filled.has(d), markFilled: async (d: string) => void filled.add(d) };
  const taskService = new TaskService(repo, history, clock);
  const planning = new PlanningService(repo, taskService, history, () => settings, ledger);
  const timeline = new TimelineService(repo, history, () => settings);
  const kinds = (id?: string) => log.list(id ? { taskId: id } : {}).map((e) => e.kind);
  return { repo, log, history, taskService, planning, timeline, kinds };
}
