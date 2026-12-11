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
});
