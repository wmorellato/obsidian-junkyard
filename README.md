# Junkyard

**Tag-driven day planning for Obsidian.** Keep every task in the Junkyard, pull tasks into daily Lanes by tag, and lay each day out on a Timeline around your fixed commitments. Every task is a plain markdown note in your vault.

![Lanes: the Junkyard drawer on the left and one Lane per day of the week](docs/assets/screenshots/lanes.png)

## How it works

```
Junkyard ──Pull──▶ Lane (a date) ──Send──▶ Timeline (hours of that date)
   ▲                  │                         │
   └──── return ──────┘                    done ▼
                                           Warehouse
```

1. **Capture** tasks into the **Junkyard** with tags, a priority, an optional deadline and a duration.
2. **Pull** tasks into a day's **Lane** by tag: *"fill Monday with `#backend`"*. Junkyard picks them by deadline, then priority, then age, up to the Lane's limit. Cards you placed by hand stay put.
3. **Send** the Lane to the **Timeline**. Tasks are placed in order within your Working Hours, around **Locks** (lunch, meetings) and inside matching **Routines** (a `#focus` block every morning).
4. **Tick** tasks off. They move to the **Warehouse**, and everything you do is recorded in **History** for timesheets and **Reports**.

## Views

| | |
|---|---|
| ![Timeline](docs/assets/screenshots/timeline.png) | ![Junkyard graph](docs/assets/screenshots/junkyard.png) |
| **Timeline**: one day, hour by hour, with Locks, Routines and Breaks. Drag blocks to move or resize them. | **Junkyard**: every open task as a graph clustered by tag. Select tags, then pull or scrap. |
| ![Reports](docs/assets/screenshots/reports.png) | ![Pull dialog](docs/assets/screenshots/pull.png) |
| **Reports**: ask *"what did I finish last month?"* in a form, then save the answer as a table or a live query block in a note. | **Pull**: see exactly what comes in, what stays and what goes back before anything moves. |

**Junkyard: Open planner layout** puts the Junkyard, Lanes and Timeline side by side. Each one is an ordinary Obsidian pane, so you can rearrange them however you like.

## Your data stays yours

- Each task is a note in `Junkyard/Tasks/`: the title is the file name, the description is the body, and everything else is frontmatter. You can edit them by hand, link to them and search them like any other note.
- Done and deleted tasks are statuses, not folders, so links never break.
- History lives in a SQLite file inside the plugin folder, with automatic daily backups.

## Install

Junkyard isn't in the community plugin list yet. To install from source:

```bash
npm install
npm run build
```

Copy `main.js`, `styles.css` and `manifest.json` into `<vault>/.obsidian/plugins/junkyard/`, then enable **Junkyard** under *Settings → Community plugins*. Then follow [Getting started](docs/getting-started.md).

## Documentation

Read the documentation at **https://wmorellato.github.io/obsidian-junkyard/**. Its source is in [`docs/`](docs/index.md). To preview it locally, run `pip install -r docs/requirements.txt && mkdocs serve`.

- [Getting started](docs/getting-started.md): install and your first five minutes
- [Settings reference](docs/settings.md)
- [Glossary](GLOSSARY.md): the exact meaning of each **bold** term
- [Design decisions](docs/adr)

## Development

```bash
npm install
npm test                  # domain, service, storage and UI tests
npm run build             # typecheck + svelte-check + bundle → main.js, styles.css
npm run dev               # watch mode
OBSIDIAN_VAULT=~/vaults/test npm run dev   # build straight into a test vault
npm run preview           # the real views on sample data, in a browser
npm run screenshots       # regenerate docs/assets/screenshots with Playwright
```

See [Development](docs/development.md) for hot reload, the preview harness and screenshots.

## License

Junkyard is free software under the [GNU General Public License v3.0 or later](LICENSE). You may use, study, share and modify it. If you distribute it, or anything based on it, you must release the source under the same licence.
