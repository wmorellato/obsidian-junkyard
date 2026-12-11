# Svelte 5 for all views, force-graph for the Junkyard

The views are built with Svelte 5 and TypeScript, and the Junkyard graph uses the canvas-based `force-graph` library.

## Considered Options

- **React/Preact (as in Kanban):** a mature ecosystem (dnd-kit), but more re-render tuning is needed for drag-heavy boards. The only React reference code, Kanban's, is GPL and can't be reused.
- **Plain DOM:** no runtime cost, but complex stateful views get hard to maintain.
- **Svelte 5 (chosen):** fine-grained reactivity, the smallest bundle, proven in Obsidian. We can legally adapt Day Planner's MIT timeline and drag code.
