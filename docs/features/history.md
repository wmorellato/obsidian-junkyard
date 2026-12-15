# History and timesheets

Every action on a task is recorded with a timestamp:

| Event | When |
|---|---|
| `created` | A task is created, in Junkyard or by hand. |
| `edited` | Fields change. `data.fields` lists them, and `data.external` is true for edits made directly in the note. |
| `moved` | Dragged into a Lane (`from`, `to`). |
| `pinned` / `unpinned` | Pin state changes. |
| `pulled` | Added by a Pull (`tags`) or Routine fill (`routine`). |
| `returned` | Sent back to the Junkyard (`reason`: `manual` or `pull`). |
| `rolled-over` | Returned because its date passed. |
| `scheduled` / `unscheduled` | Placed on or removed from a Timeline (`date`, `start`, `end` in minutes, `manual`). |
| `completed` / `reopened` | Done or undone. `completed` carries the Lane and scheduled slot. |
| `scrapped` / `restored` | Sent to or brought back from the Scrapheap. |

History is append-only. There's no undo in this version.

## Querying

History lives in a SQLite database at `<vault>/.obsidian/plugins/junkyard/junkyard.db`, which you can open with any SQLite tool. It also holds a copy of every task, rebuilt from the notes whenever Obsidian starts.

| Table / view | Contents |
|---|---|
| `tasks` | One row per task. Times are `HH:MM`. |
| `task_tags` | `(task_id, tag)` pairs. |
| `history` | `seq, at, task_id, kind, data` (JSON). |
| `timesheet` | Completed tasks with date, scheduled start and end, `parts` (the pieces of a task split around Locks, e.g. `09:00-10:00, 11:00-11:30`), `minutes` scheduled, completion time and tags. |

```sql
-- Hours per tag last week, from scheduled slots
SELECT tt.tag,
       ROUND(SUM(t.minutes) / 60.0, 1) AS hours
FROM timesheet t JOIN task_tags tt ON tt.task_id = t.id
WHERE t.date BETWEEN '2026-01-05' AND '2026-01-11'
GROUP BY tt.tag ORDER BY hours DESC;
```

If the database is lost, the `tasks` table is rebuilt from the notes, and History comes back from the latest [backup](backups.md). **Junkyard: Rebuild the database index from notes** rebuilds the task copy on demand.
