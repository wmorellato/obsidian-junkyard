# Junkyard

A personal day-planning system: every Task lives in the Junkyard until it is pulled into a day's Lane, placed on that day's Timeline, and finally completed or scrapped.

## Language

### Tasks and where they live

**Task**:
A single unit of work with a title, Tags, an optional Deadline, a Priority, a Duration and a creation date.
_Avoid_: Card, item, todo

**Tag**:
A label on a Task used for grouping, pulling and Routines.
_Avoid_: Label, category

**Deadline**:
The optional date by which a Task must be done; the primary ordering key when pulling.
_Avoid_: Due date

**Priority**:
A Task's importance level, used as the second ordering key after Deadline.
_Avoid_: Urgency, weight

**Duration**:
How long a Task occupies on the Timeline; the configured default unless the Task overrides it.
_Avoid_: Estimate, length

**Junkyard**:
The pool of all open Tasks not assigned to any Lane.
_Avoid_: Backlog, inbox

**Warehouse**:
Where completed Tasks go, each stamped with its completion date-time.
_Avoid_: Archive, done list

**Scrapheap**:
Where deleted Tasks go; they are kept, not destroyed.
_Avoid_: Trash, bin, deleted section

### Planning

**Lane**:
The set of Tasks planned for one specific calendar date, with a colour and a Capacity.
_Avoid_: Column, list, day column

**Pinned**:
A Task placed into a Lane by hand; a Pull never removes it, though it still uses the Lane's Capacity.
_Avoid_: Locked task, fixed

**Pull**:
Filling a Lane from the Junkyard with Tasks carrying all of the chosen Tags, in Deadline → Priority → creation order, while they fit the Lane's Capacity; Tasks already in the Lane that don't match go back to the Junkyard.
_Avoid_: Fetch, grab

**Capacity**:
How much work a Lane holds: its date's Working Hours minus Locks, in minutes, with a Break between Tasks. On a day without Working Hours, a number of Tasks instead.
_Avoid_: Limit, maximum, slots

**Agentic Task**:
A Task that runs on its own, e.g. carried out by an agent, while you supervise. It overlaps other work on the Timeline and doesn't use the Lane's Capacity.
_Avoid_: Background task, bot task

**Timeline**:
The hour-by-hour schedule of one date, on which a Lane's Tasks are placed.
_Avoid_: Day planner, calendar

**Working Hours**:
The configured start and end of the schedulable day for each weekday.
_Avoid_: Office hours, day bounds

**Unscheduled**:
A Task in a Lane that did not fit on that date's Timeline.
_Avoid_: Overflow, leftover

**Lock**:
A recurring time block on given weekdays during which nothing is scheduled (e.g. lunch, meetings).
_Avoid_: Reserved slot, lock period, blocked time

**Routine**:
A recurring time block on given weekdays reserved for Tasks carrying a specific Tag.
_Avoid_: Pattern, rtag

**Break**:
A configurable rest interval the Timeline inserts after each scheduled Task.
_Avoid_: Pause, gap, buffer

**Backup**:
A daily, rotated snapshot of the Junkyard database kept inside the vault.
_Avoid_: Export, dump

### Record

**Report**:
A table of Tasks chosen by a query (status, date range, Tags), grouped by day, week, month or Tag; saved as a fixed table or as a live query block.
_Avoid_: Export, view, search

**History**:
The permanent log of every action performed on Tasks (creation, move, pull, scheduling, completion, deletion).
_Avoid_: Audit log, activity
