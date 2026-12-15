import { describe, expect, it } from "vitest";
import { planTimeline, type TimelineInput } from "../../src/domain/schedule";
import { task } from "./factory";

const h = (hm: string) => {
  const [hh, mm] = hm.split(":").map(Number);
  return hh! * 60 + mm!;
};
const base = (overrides: Partial<TimelineInput> = {}): TimelineInput => ({
  working: { start: h("09:00"), end: h("17:00") },
  locks: [],
  routines: [],
  fixed: [],
  tasks: [],
  defaultDuration: 60,
  breakMinutes: 10,
  ...overrides,
});
const slots = (r: ReturnType<typeof planTimeline>) =>
  r.placements.map((p) => `${p.taskId}@${p.start / 60}`);

describe("planTimeline", () => {
  it("places tasks in lane order with a break between them", () => {
    const r = planTimeline(base({ tasks: [task({ id: "a" }), task({ id: "b" })] }));
    expect(r.placements).toEqual([
      { taskId: "a", start: h("09:00"), end: h("10:00") },
      { taskId: "b", start: h("10:10"), end: h("11:10") },
    ]);
  });

  it("does not add a break before a lock", () => {
    const r = planTimeline(
      base({
        working: { start: h("09:00"), end: h("12:00") },
        locks: [{ start: h("10:00"), end: h("11:00") }],
        tasks: [task({ id: "a" }), task({ id: "b" })],
      }),
    );
    expect(slots(r)).toEqual(["a@9", "b@11"]);
  });

  it("marks tasks that do not fit as unscheduled", () => {
    const r = planTimeline(
      base({ working: { start: h("09:00"), end: h("10:30") }, tasks: [task({ id: "a" }), task({ id: "b" })] }),
    );
    expect(slots(r)).toEqual(["a@9"]);
    expect(r.unscheduled).toEqual(["b"]);
  });

  it("reserves routine blocks for tasks with the routine tag", () => {
    const r = planTimeline(
      base({
        routines: [{ interval: { start: h("09:00"), end: h("11:00") }, tag: "rtag" }],
        tasks: [task({ id: "plain" }), task({ id: "r", tags: ["rtag"] })],
      }),
    );
    expect(slots(r)).toEqual(["r@9", "plain@11"]);
  });

  it("sends routine tasks to general time once their block is full", () => {
    const r = planTimeline(
      base({
        routines: [{ interval: { start: h("09:00"), end: h("10:00") }, tag: "rtag" }],
        tasks: [task({ id: "r1", tags: ["rtag"] }), task({ id: "r2", tags: ["rtag"] })],
      }),
    );
    expect(slots(r)).toEqual(["r1@9", "r2@10"]);
  });

  it("schedules around fixed blocks, with a break after and before them", () => {
    const r = planTimeline(
      base({
        working: { start: h("09:00"), end: h("13:00") },
        fixed: [{ taskId: "f", interval: { start: h("10:10"), end: h("11:00") } }],
        tasks: [task({ id: "a" }), task({ id: "b" })],
      }),
    );
    // 09:00-10:00 fits with a 10-minute break before the fixed block; b starts after a break.
    expect(slots(r)).toEqual(["a@9", `b@${h("11:10") / 60}`]);
  });

  it("uses a task's own duration over the default", () => {
    const r = planTimeline(base({ tasks: [task({ id: "a", duration: 30 }), task({ id: "b" })] }));
    expect(r.placements[1]).toEqual({ taskId: "b", start: h("09:40"), end: h("10:40") });
  });

  it("clips locks and routines to working hours", () => {
    const r = planTimeline(
      base({
        working: { start: h("09:00"), end: h("11:00") },
        locks: [{ start: h("08:00"), end: h("09:30") }],
        tasks: [task({ id: "a" })],
      }),
    );
    expect(slots(r)).toEqual(["a@9.5"]);
  });

  it("matches the Breaks example in docs/features/locks-routines-breaks.md", () => {
    const r = planTimeline(
      base({
        locks: [{ start: h("12:00"), end: h("13:00") }],
        tasks: [task({ id: "a" }), task({ id: "b" }), task({ id: "c" })],
      }),
    );
    expect(r.placements.map((p) => p.start)).toEqual([h("09:00"), h("10:10"), h("13:00")]);
  });

  describe("agentic tasks", () => {
    it("start together at the first unlocked minute and take no time from other tasks", () => {
      const r = planTimeline(
        base({
          locks: [{ start: h("08:00"), end: h("09:30") }],
          tasks: [task({ id: "a" })],
          agentic: [task({ id: "bot1", agentic: true, duration: 240 }), task({ id: "bot2", agentic: true })],
        }),
      );
      expect(r.placements).toEqual([
        { taskId: "a", start: h("09:30"), end: h("10:30") },
        { taskId: "bot1", start: h("09:30"), end: h("13:30") },
        { taskId: "bot2", start: h("09:30"), end: h("10:30") },
      ]);
    });

    it("are cut at the end of Working Hours, and unscheduled when Locks cover the day", () => {
      const long = task({ id: "bot", agentic: true, duration: 600 });
      expect(planTimeline(base({ agentic: [long] })).placements[0]).toEqual({ taskId: "bot", start: h("09:00"), end: h("17:00") });
      const locked = planTimeline(base({ locks: [{ start: h("09:00"), end: h("17:00") }], agentic: [long] }));
      expect(locked.unscheduled).toEqual(["bot"]);
    });
  });

  describe("splitting around Locks", () => {
    const meetings = [
      { start: h("10:00"), end: h("11:00") },
      { start: h("12:00"), end: h("13:00") },
    ];
    const day = { working: { start: h("09:00"), end: h("14:00") }, locks: meetings, split: true };

    it("splits a Task that fits no single gap across the Locks", () => {
      const r = planTimeline(base({ ...day, tasks: [task({ id: "long", duration: 150 })] }));
      expect(r.unscheduled).toEqual([]);
      expect(r.placements).toEqual([
        {
          taskId: "long",
          start: h("09:00"),
          end: h("13:30"),
          parts: [
            { start: h("09:00"), end: h("10:00") },
            { start: h("11:00"), end: h("12:00") },
            { start: h("13:00"), end: h("13:30") },
          ],
        },
      ]);
    });

    it("prefers a single gap that holds the whole Task", () => {
      const r = planTimeline(base({ ...day, working: { start: h("09:00"), end: h("17:00") }, tasks: [task({ id: "a", duration: 90 })] }));
      expect(r.placements).toEqual([{ taskId: "a", start: h("13:00"), end: h("14:30") }]);
    });

    it("keeps Breaks after earlier Tasks and leaves no piece under 15 minutes", () => {
      const r = planTimeline(
        base({ ...day, tasks: [task({ id: "first", duration: 30 }), task({ id: "long", duration: 100 })] }),
      );
      const long = r.placements.find((p) => p.taskId === "long")!;
      // 09:30 + Break → 09:40–10:00 is 20 min, then 11:00–12:00, then the last 20 min after lunch.
      expect(long.parts).toEqual([
        { start: h("09:40"), end: h("10:00") },
        { start: h("11:00"), end: h("12:00") },
        { start: h("13:00"), end: h("13:20") },
      ]);
      for (const p of long.parts!) expect(p.end - p.start).toBeGreaterThanOrEqual(15);
    });

    it("leaves the Task Unscheduled, using no time, when even the pieces don't fit", () => {
      const r = planTimeline(base({ ...day, tasks: [task({ id: "huge", duration: 400 }), task({ id: "small", duration: 30 })] }));
      expect(r.unscheduled).toEqual(["huge"]);
      expect(slots(r)).toEqual(["small@9"]);
    });

    it("stays off unless enabled", () => {
      const r = planTimeline(base({ ...day, split: false, tasks: [task({ id: "long", duration: 150 })] }));
      expect(r.unscheduled).toEqual(["long"]);
    });
  });
});
