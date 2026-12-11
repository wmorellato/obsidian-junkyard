# Task notes are the source of truth; SQLite holds the index and History

Each Task is a markdown note whose frontmatter holds its metadata, and those notes are authoritative. A sql.js (WASM) SQLite database in the plugin folder holds a rebuildable query index plus History, which exists *only* there. History isn't also written to a log file in the vault: a corrupt or lost database is the same risk as a lost log file. Daily rotated Backups inside the vault protect the database instead.

## Consequences

- If the database is lost, the index is rebuilt from notes. History is restored only from the latest Backup.
- The database can be queried from outside Obsidian with any SQLite tool, for example for timesheets.
