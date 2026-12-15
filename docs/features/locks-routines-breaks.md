# Locks, Routines and Breaks

## Locks

A **Lock** is recurring time when nothing is scheduled: lunch, a standing meeting, the school run. Each Lock has a name, weekdays, a start and an end.

*Example:* **Lunch**, Mon–Fri, 12:00–13:00.

## Routines

A **Routine** is recurring time reserved for tasks with one tag.

*Example:* **Deep work**, tag `#focus`, Mon and Wed, 09:00–11:00. On those days, the first two hours take only `#focus` tasks.

Junkyard **fills Routines automatically**. The first time a date in the current or next week is shown, it pulls as many tasks with the Routine's tag from the Junkyard as fit in the block (counting durations and Breaks), up to the Lane limit. This happens **once per date**, so if you send one back it isn't pulled in again. **Add Routine tasks** in the Lane menu runs it again by hand.

## Breaks

After each task the Timeline leaves a **Break**, 10 minutes by default. No Break is added before a Lock, at a Routine boundary or at the end of the day, because those already end the run of work. A block placed by hand is treated like a task: the plan leaves a Break before and after it.

*Example:* with a 60-minute duration, a 10-minute Break and lunch at 12:00, three tasks starting at 09:00 land at 09:00, 10:10 and 13:00. The 11:20 slot would run past 12:00, so the third task moves to after lunch.

## Splitting around Locks

A task too long for any free stretch of the day is **split into pieces** on either side of the Locks in its way, instead of staying Unscheduled. A task that fits whole somewhere, even later in the day, is never split.

- Pieces fill the earliest free time, in Lane order, like any other task.
- No piece is shorter than 15 minutes.
- A Break comes before the first piece as usual, but not between pieces: the Lock already separates them.
- If even the pieces don't add up to the task's Duration, it stays Unscheduled and takes no time.

*Example:* a 150-minute task on a 09:00–14:00 day with meetings at 10:00–11:00 and 12:00–13:00 goes in as 09:00–10:00, 11:00–12:00 and 13:00–13:30.

On the Timeline each piece is its own block, marked **1/3**, **2/3**, and so on. Moving any piece moves them all; dragging the bottom edge of the last piece changes the length. In the note the slot is written as a list, such as `scheduled: 09:00-10:00, 11:00-12:00, 13:00-13:30`. Turn **Split tasks around Locks** off to keep every task in one block.

A Routine reserved for other tags acts like a Lock here: a split task can go around it.

## Settings

| Setting | Effect |
|---|---|
| Default duration | Minutes per task unless the task sets `duration`. |
| Break | Minutes after each task. 0 turns Breaks off. |
| Split tasks around Locks | Place tasks that fit no single gap in pieces around Locks. On by default. |
| Working Hours | When anything can be scheduled, per weekday. |
| Locks | Add, rename, pick weekdays, set times, remove. |
| Routines | As for Locks, plus the tag. |
