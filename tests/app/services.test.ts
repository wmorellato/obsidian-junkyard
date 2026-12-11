import { describe, expect, it } from "vitest";
import { task } from "../domain/factory";
import { harness } from "./harness";

// 2026-01-12 is a Monday.
const MON = "2026-01-12";

describe("TaskService", () => {
  it("records creation in History", async () => {
    const h = harness();
    const t = await h.taskService.create({ title: "Write docs", tags: ["docs"], priority: 2, description: "" });
    expect(t.status).toBe("junkyard");
    expect(h.kinds(t.id)).toEqual(["created"]);
  });

  it("pins hand-moved Tasks and records the move", async () => {
    const h = harness([task({ id: "a" })]);
    await h.taskService.moveToLane("a", MON);
    expect(h.repo.get("a")).toMatchObject({ status: "lane", lane: MON, pinned: true, order: 0 });
    expect(h.kinds("a")).toEqual(["moved", "pinned"]);
  });

  it("inserts at the requested position and renumbers the Lane", async () => {
    const h = harness([
      task({ id: "x", status: "lane", lane: MON, order: 0 }),
      task({ id: "y", status: "lane", lane: MON, order: 1 }),
      task({ id: "a" }),
    ]);
    await h.taskService.moveToLane("a", MON, 1);
    expect(h.taskService.laneTasks(MON).map((t) => t.id)).toEqual(["x", "a", "y"]);
  });

  it("keeps lane and slot when completing, so the Timeline block stays", async () => {
    const slot = { start: 540, end: 600, fixed: false };
    const h = harness([task({ id: "a", status: "lane", lane: MON, scheduled: slot })]);
    await h.taskService.complete("a");
    expect(h.repo.get("a")).toMatchObject({ status: "warehouse", lane: MON, scheduled: slot });
    expect(h.repo.get("a")!.completed).toBe("2026-01-12T08:00:00.000Z");
  });

  it("scraps a Task out of its Lane", async () => {
    const h = harness([task({ id: "a", status: "lane", lane: MON, pinned: true })]);
    await h.taskService.scrap("a");
    expect(h.repo.get("a")).toMatchObject({ status: "scrapheap", pinned: false });
    expect(h.repo.get("a")!.lane).toBeUndefined();
  });

  it("reopens into the Lane when its date has not passed, else into the Junkyard", async () => {
    const h = harness([
      task({ id: "future", status: "warehouse", lane: "2026-01-14" }),
      task({ id: "past", status: "warehouse", lane: "2026-01-02" }),
    ]);
    await h.taskService.reopen("future", MON);
    await h.taskService.reopen("past", MON);
    expect(h.repo.get("future")!.status).toBe("lane");
    expect(h.repo.get("past")!.status).toBe("junkyard");
  });
});

describe("PlanningService", () => {
  it("pulls by tags and returns non-matching unpinned Tasks", async () => {
    const h = harness([
      task({ id: "stay", status: "lane", lane: MON, tags: ["ui"], pinned: true }),
      task({ id: "go", status: "lane", lane: MON, tags: ["ui"] }),
      task({ id: "be", tags: ["be"] }),
    ]);
    expect(await h.planning.pull(MON, ["be"])).toEqual({ added: 1, returned: 1 });
    expect(h.taskService.laneTasks(MON).map((t) => t.id).sort()).toEqual(["be", "stay"]);
    expect(h.kinds("go")).toEqual(["returned"]);
    expect(h.kinds("be")).toEqual(["pulled"]);
  });

  it("uses the per-weekday maximum when set", async () => {
    const junk = [1, 2, 3].map((i) => task({ id: `j${i}`, tags: ["be"] }));
    const h = harness(junk, { laneMaxByWeekday: { 1: 2 } });
    await h.planning.pull(MON, ["be"]);
    expect(h.taskService.laneTasks(MON)).toHaveLength(2);
  });

  it("fills Routines only once per date", async () => {
    const routine = { id: "r", name: "Deep work", tag: "rtag", weekdays: [1 as const], start: "09:00", end: "11:00" };
    const h = harness([task({ id: "a", tags: ["rtag"] }), task({ id: "b", tags: ["rtag"] })], { routines: [routine] });
    await h.planning.autoFillRoutines([MON], MON);
    expect(h.taskService.laneTasks(MON).map((t) => t.id)).toEqual(["a"]);
    await h.taskService.returnToJunkyard("a");
    await h.planning.autoFillRoutines([MON], MON);
    expect(h.taskService.laneTasks(MON)).toEqual([]);
  });

  it("rolls past Lanes over to the Junkyard", async () => {
    const h = harness([task({ id: "old", status: "lane", lane: "2026-01-09", pinned: true })]);
    expect(await h.planning.rollOver(MON)).toBe(1);
    expect(h.repo.get("old")).toMatchObject({ status: "junkyard", pinned: false });
    expect(h.kinds("old")).toEqual(["rolled-over"]);
  });
});

describe("TimelineService", () => {
  it("schedules the Lane around Locks and records each slot", async () => {
    const lunch = { id: "l", name: "Lunch", weekdays: [1 as const], start: "10:00", end: "11:00" };
    const h = harness(
      [task({ id: "a", status: "lane", lane: MON, order: 0 }), task({ id: "b", status: "lane", lane: MON, order: 1 })],
      { locks: [lunch] },
    );
    await h.timeline.send(MON);
    expect(h.repo.get("a")!.scheduled).toEqual({ start: 540, end: 600, fixed: false });
    expect(h.repo.get("b")!.scheduled).toEqual({ start: 660, end: 720, fixed: false });
    expect(h.kinds("b")).toEqual(["scheduled"]);
  });

  it("keeps hand-placed and completed blocks where they are", async () => {
    const h = harness([
      task({ id: "fixed", status: "lane", lane: MON, order: 0, scheduled: { start: 540, end: 600, fixed: true } }),
      task({ id: "done", status: "warehouse", lane: MON, order: 1, scheduled: { start: 610, end: 670, fixed: false } }),
      task({ id: "new", status: "lane", lane: MON, order: 2 }),
    ]);
    await h.timeline.send(MON);
    expect(h.repo.get("fixed")!.scheduled!.start).toBe(540);
    expect(h.repo.get("done")!.scheduled!.start).toBe(610);
    expect(h.repo.get("new")!.scheduled!.start).toBe(680);
  });

  it("leaves Tasks unscheduled on a day without Working Hours", async () => {
    const h = harness([task({ id: "a", status: "lane", lane: "2026-01-11" })]);
    const r = await h.timeline.send("2026-01-11");
    expect(r.unscheduled).toEqual(["a"]);
  });
});

describe("HistoryRecorder", () => {
  it("records external edits with the changed fields", () => {
    const h = harness([task({ id: "a", title: "old" })]);
    h.history.watchExternalEdits(h.repo);
    h.repo.externalEdit("a", { title: "new" });
    expect(h.log.events.at(-1)).toMatchObject({ kind: "edited", data: { fields: ["title"], external: true } });
  });
});
