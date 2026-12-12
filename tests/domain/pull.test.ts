import { describe, expect, it } from "vitest";
import { planPull, planRoutineFill, tasksToRollOver } from "../../src/domain/pull";
import { task } from "./factory";

const ids = (ts: { id: string }[]) => ts.map((t) => t.id);

describe("planPull", () => {
  it("adds matching junkyard tasks in pull order up to the lane maximum", () => {
    const junk = [
      task({ id: "late", tags: ["be"], deadline: "2026-05-01" }),
      task({ id: "soon", tags: ["be"], deadline: "2026-02-01" }),
      task({ id: "other", tags: ["ui"], deadline: "2026-01-01" }),
      task({ id: "none", tags: ["be"] }),
    ];
    const plan = planPull([], junk, ["be"], 2);
    expect(ids(plan.added)).toEqual(["soon", "late"]);
    expect(plan.returned).toEqual([]);
  });

  it("returns non-matching unpinned lane tasks and keeps matching ones", () => {
    const keep = task({ id: "keep", tags: ["be"], status: "lane" });
    const drop = task({ id: "drop", tags: ["ui"], status: "lane" });
    const plan = planPull([keep, drop], [task({ id: "new", tags: ["be"] })], ["be"], 5);
    expect(ids(plan.kept)).toEqual(["keep"]);
    expect(ids(plan.returned)).toEqual(["drop"]);
    expect(ids(plan.added)).toEqual(["new"]);
  });

  it("never removes pinned tasks, and they count toward the maximum", () => {
    const pinned = task({ id: "pin", tags: ["ui"], status: "lane", pinned: true });
    const plan = planPull([pinned], [task({ id: "a", tags: ["be"] }), task({ id: "b", tags: ["be"] })], ["be"], 2);
    expect(ids(plan.kept)).toEqual(["pin"]);
    expect(ids(plan.added)).toEqual(["a"]);
  });

  it("adds nothing when kept tasks already fill the lane", () => {
    const lane = [1, 2, 3].map((i) => task({ id: `p${i}`, status: "lane", pinned: true }));
    expect(planPull(lane, [task({ tags: ["be"] })], ["be"], 2).added).toEqual([]);
  });

  it("ignores junkyard candidates that are not open", () => {
    const done = task({ id: "done", tags: ["be"], status: "warehouse" });
    expect(planPull([], [done], ["be"], 5).added).toEqual([]);
  });
});

describe("planRoutineFill", () => {
  const routine = { tag: "rtag", minutes: 120 };
  const timing = { defaultDuration: 60, breakMinutes: 10 };

  it("adds as many tagged tasks as fit in the routine block", () => {
    // 60 + 10 + 60 = 130 > 120, so only one 60-minute task fits.
    const junk = [task({ id: "a", tags: ["rtag"] }), task({ id: "b", tags: ["rtag"] })];
    expect(ids(planRoutineFill([], junk, routine, timing, 5))).toEqual(["a"]);
  });

  it("counts routine tasks already in the lane", () => {
    const short = { defaultDuration: 30, breakMinutes: 0 };
    const lane = [task({ status: "lane", tags: ["rtag"] }), task({ status: "lane", tags: ["rtag"] })];
    const junk = [1, 2, 3].map((i) => task({ id: `j${i}`, tags: ["rtag"] }));
    expect(ids(planRoutineFill(lane, junk, routine, short, 10))).toEqual(["j1", "j2"]);
  });

  it("respects task durations and the lane maximum", () => {
    const junk = [task({ id: "a", tags: ["rtag"], duration: 30 }), task({ id: "b", tags: ["rtag"], duration: 30 })];
    expect(ids(planRoutineFill([task({ status: "lane" })], junk, routine, timing, 2))).toEqual(["a"]);
  });
});

describe("tasksToRollOver", () => {
  it("returns open lane tasks whose date has passed", () => {
    const past = task({ id: "past", status: "lane", lane: "2026-01-09" });
    const today = task({ id: "today", status: "lane", lane: "2026-01-10" });
    const done = task({ id: "done", status: "warehouse", lane: "2026-01-09" });
    expect(ids(tasksToRollOver([past, today, done], "2026-01-10"))).toEqual(["past"]);
  });
});
