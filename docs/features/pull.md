# Pull

A **Pull** fills one Lane from the Junkyard with tasks carrying **all** of the chosen tags.

![Pull dialog previewing what stays, what comes in and what goes back](../assets/screenshots/pull.png)

1. Tasks already in the Lane that are **Pinned**, or that carry all the tags, **stay**.
2. The rest **go back** to the Junkyard.
3. The Lane's remaining [Capacity](lanes.md) is filled from the Junkyard in this order (a task too long for the time left is skipped, and a shorter one after it may still fit):
   1. **Deadline**, soonest first, with tasks that have no deadline last;
   2. then **Priority**, P1 first;
   3. then **creation date**, oldest first.

The Pull dialog previews how many tasks will be added, kept and returned before you confirm. Every added task is recorded in History as `pulled`, with the tags used, and every returned one as `returned`.

You can start a Pull from a Lane's **⋯** menu, from an empty Lane's *pull by tag* link, with the **Junkyard: Pull into today…** command, or by selecting tags in the [Junkyard graph](junkyard.md). Every route opens the same dialog, so you always see the preview before anything moves.

In the tag field, type to search and press Enter (or Tab) to add a tag; press Enter on an empty field to run the Pull. After it runs, a notice says how many tasks were added and returned.

## Settings

| Setting | Effect |
|---|---|
| Working Hours, Locks, Default duration, Break | Set a Lane's Capacity. |
| Tasks per Lane / Per-weekday limit | The most tasks a Pull leaves in a Lane on a day without Working Hours. |
