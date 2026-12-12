import { describe, expect, it } from "vitest";
import { formatQuery, parseQuery, presetQuery, resolveRange, runQuery, toMarkdown, type Query } from "../../src/domain/query";
import { task } from "./factory";

const TODAY = "2026-12-11";

describe("resolveRange", () => {
  it("resolves relative ranges against today", () => {
    expect(resolveRange("last-month", TODAY)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(resolveRange("this-month", TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(resolveRange("last-7-days", TODAY)).toEqual({ from: "2026-12-05", to: "2026-12-11" });
    expect(resolveRange("this-week", TODAY, 1)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(resolveRange("2026-01-01..2026-01-31", TODAY)).toEqual({ from: "2026-01-01", to: "2026-01-31" });
    expect(resolveRange("any", TODAY)).toBeNull();
  });
});

describe("runQuery", () => {
  const done = (id: string, completed: string, tags: string[] = []) =>
    task({ id, title: id, status: "warehouse", completed, tags });
  const tasks = [
    done("a", "2026-11-03T10:00:00Z", ["be"]),
    done("b", "2026-11-03T15:00:00Z", ["ui"]),
    done("c", "2026-11-20T09:00:00Z", ["be"]),
    done("old", "2026-10-31T09:00:00Z"),
    task({ id: "open", status: "junkyard" }),
  ];

  it("finds tasks finished last month, grouped by day", () => {
    const r = runQuery(tasks, presetQuery("finished-last-month"), TODAY);
    expect(r.groups.map((g) => [g.key, g.rows.map((t) => t.id)])).toEqual([
      ["2026-11-03", ["a", "b"]],
      ["2026-11-20", ["c"]],
    ]);
    expect(r.total).toBe(3);
  });

  it("filters by tags (all must match) and groups by tag", () => {
    const q: Query = { ...presetQuery("finished-last-month"), tags: ["be"], groupBy: "tag" };
    const r = runQuery(tasks, q, TODAY);
    expect(r.groups.map((g) => [g.key, g.rows.length])).toEqual([["be", 2]]);
  });

  it("puts a task with several tags in each tag's group", () => {
    const t = done("multi", "2026-11-05T10:00:00Z", ["x", "y"]);
    const r = runQuery([t], { ...presetQuery("finished-last-month"), groupBy: "tag" }, TODAY);
    expect(r.groups.map((g) => g.key)).toEqual(["x", "y"]);
    expect(r.total).toBe(1);
  });

  it("finds overdue open tasks", () => {
    const late = task({ id: "late", deadline: "2026-12-01" });
    const fine = task({ id: "fine", deadline: "2026-12-30" });
    const r = runQuery([late, fine, done("d", "2026-12-01T00:00:00Z")], presetQuery("overdue"), TODAY);
    expect(r.groups[0]!.rows.map((t) => t.id)).toEqual(["late"]);
  });
});

describe("query text", () => {
  it("round-trips through the code block format", () => {
    const q: Query = { status: "done", date: "completed", range: "last-month", tags: ["be", "api"], groupBy: "day", columns: ["title", "tags", "completed"] };
    expect(parseQuery(formatQuery(q))).toEqual(q);
  });

  it("parses hand-written blocks leniently, with defaults", () => {
    const q = parseQuery("status: done\nrange: last-month\n# a comment\ngroup: day\ntags: #Be, api\nbogus: 1");
    expect(q).toMatchObject({ status: "done", range: "last-month", groupBy: "day", tags: ["be", "api"] });
    expect(q.errors).toEqual(['Unknown option "bogus"']);
  });

  it("accepts a preset as shorthand", () => {
    expect(parseQuery("preset: finished-last-month")).toMatchObject(presetQuery("finished-last-month"));
  });
});

describe("toMarkdown", () => {
  it("renders one table per group with a heading and count", () => {
    const r = runQuery(
      [task({ id: "a", title: "Ship | it", status: "warehouse", completed: "2026-11-03T10:00:00Z", tags: ["be"] })],
      presetQuery("finished-last-month"),
      TODAY,
    );
    const md = toMarkdown(r, { dateFormat: (d) => d });
    expect(md).toContain("### 2026-11-03 (1)");
    expect(md).toContain("| Ship \\| it |");
    expect(md).toContain("| --- |");
  });
});
