import type { Task } from "../../src/domain/task";

let seq = 0;

export function task(overrides: Partial<Task> = {}): Task {
  seq += 1;
  return {
    id: `t${seq}`,
    title: `Task ${seq}`,
    tags: [],
    priority: 3,
    created: `2026-01-01T00:00:${String(seq % 60).padStart(2, "0")}`,
    status: "junkyard",
    pinned: false,
    description: "",
    ...overrides,
  };
}
