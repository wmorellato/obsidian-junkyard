# Timeline

One day, hour by hour. The shaded area shows your **Working Hours**. **Locks** appear as grey bands and **Routines** as dashed bands; their names and tags sit in a column on the left so task blocks never cover them. A red line marks the current time. If Obsidian stays open past midnight, **Today** and the red line move to the new day, and a Timeline that was showing today follows along.

![Timeline for one day: a Routine at 09:00, Lunch as a Lock, and task blocks around them](../assets/screenshots/timeline.png)

## Sending a Lane

**Send to Timeline**, from the Timeline toolbar, a Lane's menu or the **Send today's Lane to the Timeline** command, places the Lane's open tasks **in Lane order**:

- Tasks go into free time inside Working Hours, skipping Locks.
- Routine blocks take only tasks with the Routine's tag. Those tasks fill their Routine first, then general time once it's full.
- A [Break](locks-routines-breaks.md#breaks) follows each task.
- **Blocks you moved by hand stay where they are**, and so do completed ones. Everything else is placed around them.
- A task too long for any single gap is [split around Locks](locks-routines-breaks.md#splitting-around-locks) into pieces.
- Tasks that still don't fit stay in the Lane as **Unscheduled**. They're listed at the top with a warning. They are never pushed past the end of the day.

Sending again re-plans everything except blocks you placed by hand.

### Refreshing today

When the morning didn't go to plan, **Refresh from now** (on today's Timeline only) re-plans the rest of the day. Open blocks you didn't place by hand move to after the current time, rounded up to the next 5 minutes. Blocks you placed by hand and completed ones stay where they are. Whatever no longer fits becomes Unscheduled.

### Agentic tasks

Agentic tasks run on their own while you supervise, so they don't compete with your other work for time. Each one is placed at the first minute of the day not covered by a Lock, and runs for its Duration. They sit in a narrow golden, hatched column on the right. When several overlap, they share it side by side. They're slightly faded until you hover over or focus one. You can drag, resize and complete them like any other block, and a hand-placed agentic block never pushes other tasks away.

## Adjusting by hand

- **Drag a block** to move it, in 5-minute steps.
- **Drag its bottom edge** to resize it.
- A **split task** moves as a whole when you drag any of its pieces; drag the last piece's bottom edge to change its length.
- **Drag an Unscheduled task** onto the grid to place it.
- **Right-click a block**, or use its **⋯** button, for *Open note*, *Mark as done* and *Remove from Timeline*.
- **With the keyboard:** focus a block (Tab), then use **↑/↓** to move it 5 minutes and **Shift+↑/↓** to change its length. **Enter** opens its note.

Blocks placed by hand get a pin icon. Ticking a block's circle completes the task. The block stays on the Timeline, greyed out, so the day's record stays intact.

## Settings

| Setting | Effect |
|---|---|
| Zoom | Pixels per hour. |
| Working Hours | Start and end per weekday. A day turned off has no Timeline: everything sent to it stays Unscheduled. |
| Default duration, Break | See [Locks, Routines and Breaks](locks-routines-breaks.md). |
