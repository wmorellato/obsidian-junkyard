import { describe, expect, it } from "vitest";
import { safeFileName, taskFromNote, writeTaskFrontmatter } from "../src/infra/frontmatter";
import { task } from "./domain/factory";

describe("task frontmatter", () => {
  it("round-trips every field", () => {
    const t = task({
      id: "jy-1",
      title: "Ship it",
      tags: ["be", "api"],
      deadline: "2026-02-01",
      priority: 2,
      duration: 45,
      status: "lane",
      lane: "2026-01-12",
      order: 3,
      pinned: true,
      scheduled: { start: 540, end: 585, fixed: true },
      description: "Body",
      issue: "https://github.com/o/r/issues/7",
      agentic: true,
      path: "Junkyard/Tasks/Ship it.md",
    });
    const fm: Record<string, unknown> = { aliases: ["keep me"] };
    writeTaskFrontmatter(fm, t);
    expect(fm.scheduled).toBe("09:00-09:45");
    expect(fm.aliases).toEqual(["keep me"]);
    expect(taskFromNote(fm, "Ship it", "Body\n", t.path!)).toEqual(t);
  });

  it("writes a split slot as comma-separated ranges and reads it back", () => {
    const t = task({
      id: "jy-2",
      title: "Long one",
      status: "lane",
      lane: "2026-01-12",
      scheduled: { start: 540, end: 750, fixed: false, parts: [{ start: 540, end: 600 }, { start: 660, end: 750 }] },
      path: "Long one.md",
    });
    const fm: Record<string, unknown> = {};
    writeTaskFrontmatter(fm, t);
    expect(fm.scheduled).toBe("09:00-10:00, 11:00-12:30");
    expect(taskFromNote(fm, "Long one", "", t.path!)!.scheduled).toEqual(t.scheduled);
  });

  it("removes fields that were cleared", () => {
    const fm: Record<string, unknown> = { lane: "2026-01-12", pinned: true };
    writeTaskFrontmatter(fm, task({ id: "x" }));
    expect(fm).not.toHaveProperty("lane");
    expect(fm).not.toHaveProperty("pinned");
  });

  it("ignores notes without a junkyard id", () => {
    expect(taskFromNote({ tags: ["a"] }, "Note", "", "n.md")).toBeUndefined();
  });

  it("tolerates hand-written values", () => {
    const t = taskFromNote(
      { "junkyard-id": "x", tags: "#Be, api", priority: "9", deadline: "soon", status: "bogus" },
      "T",
      "",
      "t.md",
    )!;
    expect(t).toMatchObject({ tags: ["be", "api"], priority: 3, status: "junkyard" });
    expect(t.deadline).toBeUndefined();
  });

  it("makes titles safe for file names", () => {
    expect(safeFileName('Fix: a/b "c" #1')).toBe("Fix a b c 1");
  });
});

import { runDailyBackup } from "../src/infra/backups";

describe("daily backups", () => {
  const folder = (names: string[]) => {
    const files = new Set(names);
    return {
      files,
      list: async () => [...files],
      write: async (n: string) => void files.add(n),
      remove: async (n: string) => void files.delete(n),
    };
  };

  it("writes today's snapshot once and rotates old ones", async () => {
    const f = folder(["junkyard-2026-01-01.db", "junkyard-2026-01-02.db", "notes.md"]);
    expect(await runDailyBackup(f, "2026-01-03", 2, () => new Uint8Array())).toBe(true);
    expect([...f.files].sort()).toEqual(["junkyard-2026-01-02.db", "junkyard-2026-01-03.db", "notes.md"]);
    expect(await runDailyBackup(f, "2026-01-03", 2, () => new Uint8Array())).toBe(false);
  });
});
