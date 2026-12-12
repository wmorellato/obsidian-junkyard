# Backups

Once a day, Junkyard copies its database to `Junkyard/Backups/junkyard-YYYY-MM-DD.db` and deletes the oldest copies beyond the retention limit. The check runs when Obsidian starts and then every hour. **Junkyard: Back up the database now** overwrites today's copy.

Backups are ordinary files in the vault, so your sync or git setup carries them. Avoid folders starting with a dot: Obsidian hides them, and Obsidian Sync skips them.

## Restoring

1. Close Obsidian.
2. Copy the backup you want over `<vault>/.obsidian/plugins/junkyard/junkyard.db`.
3. Open Obsidian. The task index is rebuilt from your notes, and History comes from the backup.

## Settings

| Setting | Effect |
|---|---|
| Backup folder | Where daily copies go. |
| Backups to keep | How many daily copies to keep (1–60, default 7). |
