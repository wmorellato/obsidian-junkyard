# Tasks and their notes

Every **Task** is an ordinary markdown note in the task folder (`Junkyard/Tasks` by default).

- The **file name** is the task's title. Renaming the note renames the task.
- The **body** is the task's description, and it shows on the card.
- The **frontmatter** holds everything else.

```yaml
---
junkyard-id: jy-m5x2k1ab3f      # stable id; don't change it
tags: [backend, api]
priority: 2                      # 1 (highest) to 4 (lowest)
deadline: 2026-02-01             # optional
duration: 45                     # optional, minutes; overrides the default
created: 2026-01-12T08:00:00.000Z
status: lane                     # junkyard | lane | warehouse | scrapheap
lane: 2026-01-12                 # the Lane's date, when in a Lane
order: 0                         # position in the Lane
pinned: true                     # placed by hand; a Pull never removes it
scheduled: 09:00-09:45           # slot on the Timeline
scheduled-fixed: true            # moved by hand; re-sending keeps it
completed: 2026-01-12T09:50:00.000Z
---
Write the endpoint and its tests.
```

A note only counts as a task if it has a `junkyard-id`. Other notes in the folder are ignored.

## Editing by hand

You can edit the frontmatter directly. Junkyard notices the change, updates its views and records an `edited` event in [History](history.md). Values it can't read are treated leniently: an unknown priority becomes 3, an invalid date is ignored, and an unknown status becomes `junkyard`.

## Where tasks live

| Status | Meaning |
|---|---|
| `junkyard` | Open, not planned for any day |
| `lane` | Planned for the date in `lane` |
| `warehouse` | Done. `completed` holds when. |
| `scrapheap` | Deleted. The note is kept, and it can be restored from the Junkyard view's **Scrapheap** tab. |

The Warehouse and Scrapheap are statuses, not folders, so links to a task note never break.

## Creating and editing

**Junkyard: New task**, or **New task** in any view, opens the task form. The **Tags** field suggests tags already used on tasks. Type a new name and press Enter to create a new tag. Right-click a card and choose **Edit…** to change a task later.

![New task form](../assets/screenshots/task-form.png){ width="480" }

## Settings

| Setting | Effect |
|---|---|
| Task folder | Where task notes are created and read. Changing it doesn't move existing notes. |
| Default priority | Priority given to new tasks. |
| Default duration | Minutes a task takes on the Timeline unless it sets `duration`. |
