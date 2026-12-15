import initSqlJs, { type Database } from "sql.js";
import wasmBinary from "sql.js/dist/sql-wasm.wasm";
import type { HistoryEvent, HistoryLog, TaskChange } from "../app/ports";
import { slotParts, type Task } from "../domain/task";

/** Reads and writes the database file. Kept abstract so the store does not depend on Obsidian. */
export interface BinaryFile {
  read(): Promise<Uint8Array | null>;
  write(data: Uint8Array): Promise<void>;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  path TEXT,
  status TEXT NOT NULL,
  priority INTEGER NOT NULL,
  deadline TEXT,
  duration INTEGER,
  created TEXT NOT NULL,
  lane TEXT,
  lane_order INTEGER,
  pinned INTEGER NOT NULL,
  scheduled_start TEXT,
  scheduled_end TEXT,
  scheduled_fixed INTEGER,
  completed TEXT,
  scheduled_parts TEXT,
  scheduled_minutes INTEGER
);
CREATE TABLE IF NOT EXISTS task_tags (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (task_id, tag)
);
CREATE TABLE IF NOT EXISTS history (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  task_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  data TEXT
);
CREATE INDEX IF NOT EXISTS history_task ON history(task_id);
CREATE INDEX IF NOT EXISTS history_at ON history(at);
CREATE INDEX IF NOT EXISTS tags_tag ON task_tags(tag);
`;

/** Rebuilt on every open so its columns follow the schema. */
const VIEWS = `
DROP VIEW IF EXISTS timesheet;
CREATE VIEW timesheet AS
  SELECT t.id, t.title, t.lane AS date, t.scheduled_start AS start, t.scheduled_end AS end,
         t.scheduled_parts AS parts, t.scheduled_minutes AS minutes,
         t.completed, (SELECT group_concat(tag, ' ') FROM task_tags WHERE task_id = t.id) AS tags
  FROM tasks t WHERE t.status = 'warehouse';
`;

/** Columns added after 0.2.0; older databases get them on open. */
const ADDED_COLUMNS: [name: string, type: string][] = [
  ["scheduled_parts", "TEXT"],
  ["scheduled_minutes", "INTEGER"],
];

const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * SQLite (sql.js) database holding a queryable copy of every Task and the History log.
 * History lives only here; Backups protect it.
 */
export class SqliteStore implements HistoryLog {
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  private constructor(
    private readonly db: Database,
    private readonly file: BinaryFile,
    private readonly saveDelayMs: number,
  ) {}

  static async open(file: BinaryFile, saveDelayMs = 2000): Promise<SqliteStore> {
    const SQL = await initSqlJs({ wasmBinary: wasmBinary.buffer as ArrayBuffer });
    const existing = await file.read();
    const db = existing ? new SQL.Database(existing) : new SQL.Database();
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec(SCHEMA);
    const have = new Set((db.exec("PRAGMA table_info(tasks)")[0]?.values ?? []).map((row) => String(row[1])));
    for (const [name, type] of ADDED_COLUMNS) if (!have.has(name)) db.exec(`ALTER TABLE tasks ADD COLUMN ${name} ${type};`);
    db.exec(VIEWS);
    return new SqliteStore(db, file, saveDelayMs);
  }

  /** Replaces the task index with the given Tasks (the notes are the source of truth). */
  reindex(tasks: Task[]): void {
    this.db.exec("BEGIN; DELETE FROM task_tags; DELETE FROM tasks;");
    for (const t of tasks) this.upsert(t);
    this.db.exec("COMMIT;");
    this.touch();
  }

  apply(change: TaskChange): void {
    if (change.kind === "removed") this.db.run("DELETE FROM tasks WHERE id = ?", [change.id]);
    else this.upsert(change.task);
    this.touch();
  }

  record(e: HistoryEvent): void {
    this.db.run("INSERT INTO history (at, task_id, kind, data) VALUES (?, ?, ?, ?)", [
      e.at,
      e.taskId,
      e.kind,
      e.data ? JSON.stringify(e.data) : null,
    ]);
    this.touch();
  }

  list(filter: { taskId?: string; since?: string; until?: string } = {}): HistoryEvent[] {
    const where: string[] = [];
    const params: string[] = [];
    if (filter.taskId) (where.push("task_id = ?"), params.push(filter.taskId));
    if (filter.since) (where.push("at >= ?"), params.push(filter.since));
    if (filter.until) (where.push("at <= ?"), params.push(filter.until));
    const stmt = this.db.prepare(
      `SELECT at, task_id, kind, data FROM history ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY seq`,
    );
    stmt.bind(params);
    const out: HistoryEvent[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject() as { at: string; task_id: string; kind: HistoryEvent["kind"]; data: string | null };
      out.push({ at: r.at, taskId: r.task_id, kind: r.kind, ...(r.data ? { data: JSON.parse(r.data) } : {}) });
    }
    stmt.free();
    return out;
  }

  export(): Uint8Array {
    return this.db.export();
  }

  async flush(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.dirty) return;
    this.dirty = false;
    await this.file.write(this.db.export());
  }

  async close(): Promise<void> {
    await this.flush();
    this.db.close();
  }

  private upsert(t: Task) {
    const parts = t.scheduled ? slotParts(t.scheduled) : null;
    this.db.run(
      `INSERT OR REPLACE INTO tasks (id, title, path, status, priority, deadline, duration, created, lane, lane_order,
        pinned, scheduled_start, scheduled_end, scheduled_fixed, completed, scheduled_parts, scheduled_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.id, t.title, t.path ?? null, t.status, t.priority, t.deadline ?? null, t.duration ?? null, t.created,
        t.lane ?? null, t.order ?? null, t.pinned ? 1 : 0,
        t.scheduled ? hm(t.scheduled.start) : null, t.scheduled ? hm(t.scheduled.end) : null,
        t.scheduled ? (t.scheduled.fixed ? 1 : 0) : null, t.completed ?? null,
        parts ? parts.map((x) => `${hm(x.start)}-${hm(x.end)}`).join(", ") : null,
        parts ? parts.reduce((sum, x) => sum + x.end - x.start, 0) : null,
      ],
    );
    this.db.run("DELETE FROM task_tags WHERE task_id = ?", [t.id]);
    for (const tag of t.tags) this.db.run("INSERT OR IGNORE INTO task_tags (task_id, tag) VALUES (?, ?)", [t.id, tag]);
  }

  private touch() {
    this.dirty = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.saveDelayMs);
  }
}
