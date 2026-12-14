# Junkyard view

A graph of every open task in the Junkyard. **Tags are solid hub nodes** sized by how many tasks carry them, and each **task is a ring** linked to its tags, so tasks that share tags cluster together. Each task ring takes its **Priority colour**, so urgent work stands out. Other colours follow your theme, like Obsidian's graph view, and your accent colour marks what's selected. Task labels appear once you zoom in, or when the task is selected.

![Junkyard graph: tags as solid hubs, tasks as rings linked to their tags](../assets/screenshots/junkyard.png)

Keyboard and screen-reader users get the same tag selection as a list of checkboxes behind the graph.

## Selecting

- **Click a tag** to select it. Tasks that don't carry *all* selected tags fade.
- **Click a task** to select it. **Double-click** it to open its note.
- **Shift-drag** to box-select every tag and task inside the box.
- **Click the background** to clear the selection.
- Type in the search box to highlight tasks by title.

## Acting on a selection

The selection bar appears at the bottom:

- **Lane:** the target day (today and the next two weeks).
- **Pull into Lane…:** opens the [Pull](pull.md) dialog with the selected tags and Lane, showing its preview first.
- **Move selected:** moves the selected tasks into the Lane by hand, which Pins them. It stops when the Lane is full.
- **Scrap:** sends the selected tasks to the Scrapheap. A notice offers **Undo**.

## Warehouse and Scrapheap tabs

The tabs at the top switch to plain lists of completed and scrapped tasks. **Reopen** brings a completed task back to its Lane if that date hasn't passed, and otherwise to the Junkyard. **Restore** brings a scrapped task back to the Junkyard.

## Settings

| Setting | Effect |
|---|---|
| Junkyard graph → Tag colour | Fill of tag nodes. Empty (default) follows the theme. |
| Junkyard graph → Colour tasks by Priority | On (default): task rings use the Priority colours. Off: they use the task colour below. |
| Junkyard graph → Task colour | Ring colour of task nodes when not coloured by Priority. Empty (default) follows the theme. |
| Junkyard graph → Link visibility | Opacity of the lines between tasks and tags. |

The selection colour follows your theme's accent colour.
