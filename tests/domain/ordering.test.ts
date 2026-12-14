import { describe, expect, it } from "vitest";
import { byLaneOrder, byPullOrder, hasAllTags, normalizeTag } from "../../src/domain/task";
import { task } from "./factory";

describe("pull order", () => {
  it("sorts by deadline first, tasks without deadline last", () => {
    const a = task({ id: "a" });
    const b = task({ id: "b", deadline: "2026-03-01" });
    const c = task({ id: "c", deadline: "2026-02-01" });
    expect([a, b, c].sort(byPullOrder).map((t) => t.id)).toEqual(["c", "b", "a"]);
  });

  it("breaks deadline ties by priority (1 is highest)", () => {
    const a = task({ id: "a", deadline: "2026-02-01", priority: 4 });
    const b = task({ id: "b", deadline: "2026-02-01", priority: 1 });
    expect([a, b].sort(byPullOrder).map((t) => t.id)).toEqual(["b", "a"]);
  });

  it("breaks priority ties by creation date, oldest first", () => {
    const a = task({ id: "a", created: "2026-01-05T10:00:00" });
    const b = task({ id: "b", created: "2026-01-02T10:00:00" });
    expect([a, b].sort(byPullOrder).map((t) => t.id)).toEqual(["b", "a"]);
  });
});

describe("lane order", () => {
  it("keeps agentic tasks after the others, whatever their order", () => {
    const bot = task({ id: "bot", agentic: true, order: 0 });
    const a = task({ id: "a", order: 2 });
    const b = task({ id: "b", order: 1 });
    expect([bot, a, b].sort(byLaneOrder).map((t) => t.id)).toEqual(["b", "a", "bot"]);
  });
});

describe("tags", () => {
  it("normalizes case and leading hash", () => {
    expect(normalizeTag("#Backend")).toBe("backend");
  });

  it("matches only when every requested tag is present", () => {
    const t = task({ tags: ["backend", "api"] });
    expect(hasAllTags(t, ["#Backend"])).toBe(true);
    expect(hasAllTags(t, ["backend", "ui"])).toBe(false);
    expect(hasAllTags(t, [])).toBe(true);
  });
});
