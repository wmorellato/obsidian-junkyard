import { describe, expect, it } from "vitest";
import { SqliteStore } from "../src/infra/sqliteStore";
import { task } from "./domain/factory";

describe("SqliteStore", () => {
  it("indexes tasks, records history and persists across reopen", async () => {
    let saved: Uint8Array | null = null;
    const file = { read: async () => saved, write: async (d: Uint8Array) => void (saved = d) };
    const store = await SqliteStore.open(file, 0);
    store.reindex([task({ id: "a", tags: ["be"], status: "warehouse", lane: "2026-01-12", scheduled: { start: 540, end: 600, fixed: false } })]);
    store.record({ at: "2026-01-12T09:00:00Z", taskId: "a", kind: "completed", data: { lane: "2026-01-12" } });
    await store.close();

    const reopened = await SqliteStore.open(file, 0);
    expect(reopened.list({ taskId: "a" })).toEqual([
      { at: "2026-01-12T09:00:00Z", taskId: "a", kind: "completed", data: { lane: "2026-01-12" } },
    ]);
    await reopened.close();
  });

  it("indexes a split slot's pieces and minutes for timesheets", async () => {
    const file = { read: async () => null, write: async () => {} };
    const store = await SqliteStore.open(file, 0);
    store.reindex([
      task({
        id: "s",
        status: "warehouse",
        lane: "2026-01-12",
        scheduled: { start: 540, end: 780, fixed: false, parts: [{ start: 540, end: 600 }, { start: 720, end: 780 }] },
      }),
    ]);
    const db = (store as unknown as { db: { exec(sql: string): { values: unknown[][] }[] } }).db;
    expect(db.exec("SELECT start, end, parts, minutes FROM timesheet")[0]!.values).toEqual([
      ["09:00", "13:00", "09:00-10:00, 12:00-13:00", 120],
    ]);
    await store.close();
  });

  it("adds new columns to a database from an older version", async () => {
    const initSqlJs = (await import("sql.js")).default;
    const wasm = (await import("sql.js/dist/sql-wasm.wasm")).default as Uint8Array;
    const SQL = await initSqlJs({ wasmBinary: wasm.buffer as ArrayBuffer });
    const old = new SQL.Database();
    old.exec(`CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, path TEXT, status TEXT NOT NULL,
      priority INTEGER NOT NULL, deadline TEXT, duration INTEGER, created TEXT NOT NULL, lane TEXT, lane_order INTEGER,
      pinned INTEGER NOT NULL, scheduled_start TEXT, scheduled_end TEXT, scheduled_fixed INTEGER, completed TEXT);`);
    const bytes = old.export();
    const store = await SqliteStore.open({ read: async () => bytes, write: async () => {} }, 0);
    store.reindex([task({ id: "a", status: "warehouse", lane: "2026-01-12", scheduled: { start: 540, end: 600, fixed: false } })]);
    const db = (store as unknown as { db: { exec(sql: string): { values: unknown[][] }[] } }).db;
    expect(db.exec("SELECT minutes FROM timesheet")[0]!.values).toEqual([[60]]);
    await store.close();
  });
});
