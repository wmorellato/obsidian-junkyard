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
scheduled: 09:00-09:45           # slot on the Timeline; a list such as 09:00-10:00, 11:00-11:30 when split around Locks
scheduled-fixed: true            # moved by hand; re-sending keeps it
completed: 2026-01-12T09:50:00.000Z
agentic: true                    # runs on its own; overlaps other work
issue: https://github.com/owner/repo/issues/12   # the GitHub issue it came from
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

**Junkyard: New task**, or **New task** in any view, opens the task form. The **Tags** field suggests tags already used on tasks. Type a new name and press Enter to create a new tag. **Escape** closes the tag suggestions first; pressing it again on a form with changes asks before discarding them. Right-click a card and choose **Edit…** to change a task later.

**From a GitHub issue:** open the folded **GitHub issue** section at the top of the form (it starts open when editing a task that already links one), then paste an issue link (`https://github.com/owner/repo/issues/12` or `owner/repo#12`) into it, or type one and press **Fill**. The title and description are filled in if they're empty, and the issue's labels are added as tags. The link is saved on the task, and its card shows an icon that opens the issue. Public repositories work as they are. For private ones, or to raise GitHub's limit of 60 requests an hour, add a token in settings.

**Agentic:** tick **Agentic** for work that runs on its own while you supervise, such as a long agent session. See [Lanes](lanes.md) and [Timeline](timeline.md#agentic-tasks).

![New task form](../assets/screenshots/task-form.png){ width="480" }

## Settings

| Setting | Effect |
|---|---|
| Task folder | Where task notes are created and read. Changing it doesn't move existing notes. |
| Default priority | Priority given to new tasks. |
| Default duration | Minutes a task takes on the Timeline unless it sets `duration`. |
| Agentic colour | Colour of agentic tasks on cards and the Timeline. Default: olive gold. |
| GitHub token | Optional personal access token (read access to Issues) for private repositories. Stored in plain text in `data.json`. |
