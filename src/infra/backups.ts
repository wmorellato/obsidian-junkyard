/** Writes one dated snapshot per day and keeps only the newest `retention` of them. */

export interface BackupFolder {
  list(): Promise<string[]>;
  write(name: string, data: Uint8Array): Promise<void>;
  remove(name: string): Promise<void>;
}

const NAME = /^junkyard-(\d{4}-\d{2}-\d{2})\.db$/;

export const backupName = (date: string) => `junkyard-${date}.db`;

/** Returns true when a new snapshot was written. */
export async function runDailyBackup(
  folder: BackupFolder,
  today: string,
  retention: number,
  snapshot: () => Uint8Array,
): Promise<boolean> {
  const existing = (await folder.list()).filter((n) => NAME.test(n)).sort();
  let wrote = false;
  if (!existing.includes(backupName(today))) {
    await folder.write(backupName(today), snapshot());
    existing.push(backupName(today));
    existing.sort();
    wrote = true;
  }
  const keep = Math.max(1, retention);
  for (const old of existing.slice(0, Math.max(0, existing.length - keep))) await folder.remove(old);
  return wrote;
}
