import { get } from "svelte/store";
import { describe, expect, it } from "vitest";
import { dayClock } from "../src/ui/dayClock";

describe("dayClock", () => {
  it("rolls over to the new date while staying open", () => {
    let now = new Date(2026, 11, 14, 23, 59);
    const clock = dayClock(() => now);
    expect(get(clock.date)).toBe("2026-12-14");
    expect(clock.tick()).toBe(false);
    now = new Date(2026, 11, 15, 0, 0, 30);
    expect(clock.tick()).toBe(true);
    expect(clock.current()).toBe("2026-12-15");
    expect(get(clock.date)).toBe("2026-12-15");
  });
});
