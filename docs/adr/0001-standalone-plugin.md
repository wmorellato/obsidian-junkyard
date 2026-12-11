# Standalone plugin, no dependency on Kanban or Day Planner

Junkyard draws its own Junkyard graph, Lanes board and Timeline instead of feeding the Kanban or Day Planner plugins. Locks, Routines, Breaks, Lane colours and limits, Pinned Tasks and History all need control those plugins don't expose. Feeding them would also tie us to their file formats. The visual style borrows from those plugins, but only Day Planner's code (MIT) may be reused. Kanban (GPL-3) and InfraNodus (AGPL-3) are visual references only.
