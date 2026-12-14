import { describe, expect, it } from "vitest";
import { dayCapacity, fillLane, fits, isFull, laneLoad } from "../../src/domain/capacity";
import { task } from "./factory";

const T = { defaultDuration: 60, breakMinutes: 10 };
const minutes = (capacity: number) => ({ kind: "minutes" as const, capacity });

describe("dayCapacity", () => {
  const working = { start: 540, end: 1020 };
  it("subtracts Locks, clipped to Working Hours and without double-counting overlaps", () => {
    expect(dayCapacity(working, [])).toBe(480);
    expect(dayCapacity(working, [{ start: 720, end: 780 }])).toBe(420);
    expect(dayCapacity(working, [{ start: 720, end: 780 }, { start: 750, end: 810 }])).toBe(390);
    expect(dayCapacity(working, [{ start: 480, end: 570 }, { start: 1000, end: 1100 }])).toBe(430);
    expect(dayCapacity(working, [{ start: 0, end: 1440 }])).toBe(0);
  });
});

describe("laneLoad", () => {
  it("adds durations and a Break between Tasks, leaving agentic ones out", () => {
    const lane = [task({ duration: 30 }), task(), task({ agentic: true, duration: 300 })];
    expect(laneLoad(lane, T)).toEqual({ count: 2, minutes: 100 });
    expect(laneLoad([], T)).toEqual({ count: 0, minutes: 0 });
  });
});

describe("fits / fillLane / isFull", () => {
  it("checks the Task's own duration plus a Break", () => {
    const lane = [task({ id: "a", duration: 60 })];
    expect(fits(lane, task({ duration: 50 }), minutes(120), T)).toBe(true);
    expect(fits(lane, task({ duration: 51 }), minutes(120), T)).toBe(false);
    // A Task already in the Lane is not counted twice.
    expect(fits(lane, lane[0]!, minutes(60), T)).toBe(true);
  });

  it("fills greedily and skips what doesn't fit", () => {
    const picks = fillLane([], [task({ id: "x", duration: 90 }), task({ id: "y", duration: 60 }), task({ id: "z", duration: 20 })], minutes(120), T);
    expect(picks.map((t) => t.id)).toEqual(["x", "z"]);
  });

  it("is full once a default-length Task no longer fits", () => {
    expect(isFull([task({ duration: 60 })], minutes(130), T)).toBe(false);
    expect(isFull([task({ duration: 60 })], minutes(129), T)).toBe(true);
    expect(isFull([task(), task()], { kind: "count", max: 2 }, T)).toBe(true);
  });
});
