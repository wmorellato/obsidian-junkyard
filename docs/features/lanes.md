# Lanes

One Lane per **calendar date**, for one week at a time. Use the arrows to move between weeks and **This week** to come back. Today's Lane has a stronger border and a *Today* badge.

![Lanes view for one week, with the Junkyard drawer on the left](../assets/screenshots/lanes.png)

## Moving tasks

- **Drag** a card to reorder it within a Lane or to move it to another Lane. A card you place by hand is **Pinned**: a later Pull won't remove it.
- **Drag** a card onto the **Junkyard** drawer on the left to send it back.
- A Lane holds at most its **limit** of open tasks (shown as `3/5`). A full Lane refuses new drops and says so (*Lane full · 5/5*), but you can still reorder inside it.
- Without a mouse, use a card's **⋯ → Move to…**.
- Past Lanes are read-only. When Obsidian opens, unfinished tasks from past dates go back to the Junkyard automatically, each recorded in History as `rolled-over`.

## Lane menu (⋯)

Click a Lane's **date** to show that day on any open Timeline (handy in the planner layout).

| Item | What it does |
|---|---|
| Pull tasks by tag… | Opens the [Pull](pull.md) dialog. |
| Add Routine tasks | Adds Junkyard tasks with each Routine's tag until the Routine is full. |
| Send to Timeline | Lays the Lane out on the Timeline and opens it. |
| Open Timeline | Opens the Timeline for this date. |
| Lane colour… | Colours this day only, or every Monday (for example). |
| Return all to Junkyard | Empties the Lane. A notice offers **Undo**. |

## Filtering

The **Filter by tag** field in the toolbar hides cards that don't carry every chosen tag, in the Lanes and in the drawer. **New task** pre-fills the tags you are filtering by.

Completed tasks collapse under **N done** at the bottom of their Lane.

Each Lane shows its weekday colour as a dot and a thin top edge; the rest stays neutral so the cards stand out. On narrow panes the Junkyard drawer starts closed.

## Settings

| Setting | Effect |
|---|---|
| Week starts on | First day shown. |
| Show weekends | Hide Saturday and Sunday. |
| Tasks per Lane | Default limit for every Lane. |
| Per-weekday limit and colour | Override the limit for a weekday, and set each weekday's colour. |
| Palette | Colours offered in the Lane colour dialog. |
| Lane date format | Moment.js format of Lane headers. |
