# Junkyard

Junkyard is a day-planning plugin for Obsidian. Every task starts in the **Junkyard**. You **Pull** tasks into a day's **Lane** by tag, then send the Lane to that day's **Timeline**, where tasks are laid out around your **Locks** and **Routines**. Finished tasks go to the **Warehouse**, deleted ones to the **Scrapheap**, and every action is recorded in **History**.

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

## Concepts

Words in **bold** have exact meanings, defined in the [glossary](../GLOSSARY.md).

- [Tasks and their notes](features/tasks.md)
- [Cards](features/cards.md)
- [Pull](features/pull.md)
- [Locks, Routines and Breaks](features/locks-routines-breaks.md)
- [History and timesheets](features/history.md)
- [Backups](features/backups.md)

All settings are listed in one place in the [settings reference](settings.md). Design decisions are recorded in [docs/adr](adr/).
