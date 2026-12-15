import { writable, type Readable } from "svelte/store";
import { toIsoDate } from "../domain/dates";
import type { IsoDate } from "../domain/task";

/** Today's date as a store. `tick()` re-reads the clock and reports whether the date rolled over. */
export interface DayClock {
  date: Readable<IsoDate>;
  current(): IsoDate;
  tick(): boolean;
}

export function dayClock(now: () => Date = () => new Date()): DayClock {
  let current = toIsoDate(now());
  const store = writable(current);
  return {
    date: { subscribe: store.subscribe },
    current: () => current,
    tick() {
      const next = toIsoDate(now());
      if (next === current) return false;
      current = next;
      store.set(next);
      return true;
    },
  };
}
