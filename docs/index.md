# Junkyard

Junkyard is a day-planning plugin for Obsidian. Every task starts in the **Junkyard**. You **Pull** tasks into a day's **Lane** by tag, then send the Lane to that day's **Timeline**, where tasks are laid out around your **Locks** and **Routines**. Finished tasks go to the **Warehouse**, deleted ones to the **Scrapheap**, and every action is recorded in **History**.

![Lanes view: the Junkyard drawer on the left and one Lane per day](assets/screenshots/lanes.png)

```
Junkyard ──Pull──▶ Lane (a date) ──Send──▶ Timeline (hours of that date)
   ▲                  │                         │
   └──── return ──────┘                    done ▼
                                           Warehouse
```

## The three views

| View | What it's for | Open it with |
|---|---|---|
| [Junkyard](features/junkyard.md) | All open tasks as a graph clustered by tag. Select tags, pull, scrap. | Recycle icon in the ribbon, or **Junkyard: Open Junkyard** |
| [Lanes](features/lanes.md) | One column per day of the week. Drag, pull, reorder. | Columns icon, or **Junkyard: Open Lanes** |
| [Timeline](features/timeline.md) | One day, hour by hour, with Locks, Routines and Breaks. | Calendar-clock icon, or **Junkyard: Open Timeline** |
| [Reports](features/reports.md) | Query tasks with a form; results as tables you can save into notes. | Table icon, or **Junkyard: Open Reports** |

### Planner layout

**Junkyard: Open planner layout** arranges the views side by side: the Junkyard graph on the left, Lanes in the middle and the Timeline on the right. Click a Lane's date to show that day on the Timeline. Every view is an ordinary Obsidian pane, so you can also drag them anywhere (a sidebar, a second window) and save the arrangement with Obsidian's Workspaces.

## Concepts

Words in **bold** have exact meanings, defined in the [glossary](glossary.md).

- [Tasks and their notes](features/tasks.md)
- [Cards](features/cards.md)
- [Pull](features/pull.md)
- [Locks, Routines and Breaks](features/locks-routines-breaks.md)
- [History and timesheets](features/history.md)
- [Backups](features/backups.md)

All settings are listed in one place in the [settings reference](settings.md). Design decisions are recorded as ADRs, starting with [Standalone plugin](adr/0001-standalone-plugin.md).
