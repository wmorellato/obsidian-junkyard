# Reports and query blocks

**Reports** answers questions like *what did I finish last month?* from a form, and shows the answer as tables. Open it from the table icon in the ribbon or with **Junkyard: Open Reports**.

![Reports: the query form on the left, results grouped by day on the right](../assets/screenshots/reports.png)

## The form

| Field | Options |
|---|---|
| Preset | *Finished last month*, *Finished this week*, *Finished today*, *Planned this week*, *Overdue*, *Created in the last 7 days*. Choosing one fills in the rest; changing any field switches to *Custom*. |
| Tasks | Done (Warehouse), Open (Junkyard and Lanes), Planned (in a Lane), Scrapped, or All. |
| By date | Which date the range applies to and rows are sorted by: Completed, Created, Deadline or Lane date. |
| Range | Any time, Today, This week, Last week, This month, Last month, Last 7 days, Last 30 days, Before today, or custom dates. |
| Tags | Tasks must carry **all** of them. |
| Group by | Day, Week, Month, Tag (a task with several tags appears under each), or no grouping. |
| Columns | Task, Tags, Priority, Deadline, Created, Completed, Lane, Scheduled, Duration. |

*Example:* everything finished last month, one table per day: pick **Finished last month**. That's the default.

Click a task's title in the results to open its note.

## Saving results

- **Save as table** writes the results as they are now, as Markdown tables under a heading per group, into a new note in the reports folder. Use it for a record that shouldn't change, such as a timesheet you send.
- **Save as live note** writes a note containing a query block (below). It shows the same tables, and they update whenever tasks change.

## Query blocks

Put a fenced block with the language `junkyard` in any note:

````markdown
```junkyard
status: done
date: completed
range: last-month
tags: #backend
group: day
columns: title, tags, completed, scheduled
```
````

It renders as a live table. **Open in Reports**, under the table, loads the same query into the form. **Junkyard: Insert query block** adds a starter block at the cursor.

| Option | Values | Default |
|---|---|---|
| `preset` | any preset name, e.g. `finished-last-month` (other options then override it) | none |
| `status` | `done`, `open`, `planned`, `scrapped`, `any` | `any` |
| `date` | `completed`, `created`, `deadline`, `lane` | `completed` |
| `range` | `any`, `today`, `this-week`, `last-week`, `this-month`, `last-month`, `last-7-days`, `last-30-days`, `before-today`, or `2026-01-01..2026-01-31` | `any` |
| `tags` | tags separated by spaces or commas, with or without `#` | none |
| `group` | `day`, `week`, `month`, `tag`, `none` | `none` |
| `columns` | any of `title`, `tags`, `priority`, `deadline`, `created`, `completed`, `lane`, `scheduled`, `duration` | `title, tags, priority, deadline` |

Lines starting with `#` (followed by a space) or `//` are comments. Mistakes don't break the block: it shows what it didn't understand above the table.

Week ranges follow the **Week starts on** setting.

## Going further

For questions the form can't answer, the database holds every task plus the full [History](history.md), and you can query it with SQL in any SQLite tool.

## Settings

| Setting | Effect |
|---|---|
| Reports folder | Where saved reports go. Default `Junkyard/Reports`. |
| Report date format | Moment.js format for dates in Reports and query blocks. Default `ddd D MMM YYYY`. |
