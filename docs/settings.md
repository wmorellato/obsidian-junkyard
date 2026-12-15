# Settings reference

All settings are in *Settings → Junkyard*. **Reset all settings**, at the bottom, restores the defaults without touching tasks or History.

| Section | Setting | Default | Details |
|---|---|---|---|
| Storage | Task folder | `Junkyard/Tasks` | [Tasks](features/tasks.md) |
| Storage | Backup folder | `Junkyard/Backups` | [Backups](features/backups.md) |
| Storage | Backups to keep | 7 | [Backups](features/backups.md) |
| Storage | Reports folder | `Junkyard/Reports` | [Reports](features/reports.md) |
| Storage | Report date format | `ddd D MMM YYYY` | [Reports](features/reports.md) |
| Tasks | Default priority | P3 | [Tasks](features/tasks.md) |
| Tasks | Default duration | 60 min | [Locks, Routines and Breaks](features/locks-routines-breaks.md) |
| Tasks | Break | 10 min | [Locks, Routines and Breaks](features/locks-routines-breaks.md#breaks) |
| Tasks | Split tasks around Locks | on | [Locks, Routines and Breaks](features/locks-routines-breaks.md#splitting-around-locks) |
| Tasks | Show priority on cards | P1 and P2 | [Cards](features/cards.md) |
| Tasks | Show creation date on cards | off | [Cards](features/cards.md) |
| Tasks | Priority colours | red, amber, blue, grey | [Cards](features/cards.md) |
| Tasks | Agentic colour | olive gold | [Tasks](features/tasks.md) |
| Tasks | GitHub token | empty | [Tasks](features/tasks.md#creating-and-editing) |
| Lanes | Week starts on | Monday | [Lanes](features/lanes.md) |
| Lanes | Show weekends | on | [Lanes](features/lanes.md) |
| Lanes | Tasks per Lane on days without Working Hours | 5 | [Lanes](features/lanes.md) |
| Lanes | Per-weekday limit and colour | none, palette colours | [Lanes](features/lanes.md) |
| Lanes | Palette | 8 colours | [Lanes](features/lanes.md) |
| Lanes | Description lines on cards | 2 | [Cards](features/cards.md) |
| Lanes | Lane date format | `ddd D MMM` | [Lanes](features/lanes.md) |
| Lanes | Creation date format | `D MMM YYYY` | [Cards](features/cards.md) |
| Timeline | Zoom | 60 px/hour | [Timeline](features/timeline.md) |
| Timeline | Working Hours | Mon–Fri 09:00–17:00 | [Timeline](features/timeline.md) |
| Timeline | Locks | none | [Locks, Routines and Breaks](features/locks-routines-breaks.md) |
| Timeline | Routines | none | [Locks, Routines and Breaks](features/locks-routines-breaks.md) |
| Junkyard graph | Tag colour, Task colour | follow theme | [Junkyard view](features/junkyard.md) |
| Junkyard graph | Colour tasks by Priority | on | [Junkyard view](features/junkyard.md) |
| Junkyard graph | Link visibility | 35% | [Junkyard view](features/junkyard.md) |

Per-day Lane colours chosen from a Lane's menu are stored alongside these settings and don't appear in the settings tab.

Settings are saved in `<vault>/.obsidian/plugins/junkyard/data.json`. That includes the GitHub token, in plain text, so leave it empty if that file syncs somewhere you don't trust.
