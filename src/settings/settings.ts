import type { Weekday } from "../domain/dates";
import type { IsoDate, Priority } from "../domain/task";

export interface DayHours {
  /** `HH:MM` */
  start: string;
  end: string;
}

export interface RecurringBlock {
  id: string;
  name: string;
  weekdays: Weekday[];
  /** `HH:MM` */
  start: string;
  end: string;
}

export type LockSetting = RecurringBlock;

export interface RoutineSetting extends RecurringBlock {
  tag: string;
}

export interface JunkyardSettings {
  // Storage
  taskFolder: string;
  backupFolder: string;
  backupRetention: number;
  reportsFolder: string;

  // GitHub
  /** Personal access token for private repositories and a higher rate limit. Stored in plain text in data.json. */
  githubToken: string;

  // Tasks
  defaultPriority: Priority;
  defaultDuration: number;
  breakMinutes: number;
  /** A Task that fits no single gap on the Timeline is split into pieces around Locks. */
  splitAroundLocks: boolean;

  // Lanes
  weekStart: Weekday;
  showWeekends: boolean;
  laneMax: number;
  laneMaxByWeekday: Partial<Record<Weekday, number>>;
  palette: string[];
  laneColors: Record<Weekday, string>;
  laneColorOverrides: Record<IsoDate, string>;
  cardDescriptionLines: number;
  /** Moment.js format for Lane headers. */
  laneDateFormat: string;
  /** Moment.js format for creation dates on cards. */
  createdDateFormat: string;
  /** Moment.js format for dates in Reports and query blocks. */
  reportDateFormat: string;
  priorityColors: Record<Priority, string>;
  /** Colour of agentic Tasks on cards and the Timeline. */
  agenticColor: string;
  /** Priority badges show only for priorities at or above this one (1 = only P1). 4 shows all. */
  showPriorityUpTo: Priority;
  showCreatedDate: boolean;

  // Timeline
  workingHours: Record<Weekday, DayHours | null>;
  locks: LockSetting[];
  routines: RoutineSetting[];
  /** Pixels per hour on the Timeline. */
  timelineZoom: number;

  // Junkyard graph (empty colour = follow the theme, like Obsidian's graph view)
  graphTagColor: string;
  graphTaskColor: string;
  graphLinkOpacity: number;
  /** Task rings take their Priority colour instead of the single task colour. */
  graphColorByPriority: boolean;
}

const weekday: DayHours = { start: "09:00", end: "17:00" };

export const DEFAULT_PALETTE = [
  "#e07a5f", "#f2cc8f", "#81b29a", "#3d85c6", "#9b72cf", "#e8a0bf", "#6c8ea0", "#c9b458",
];

export const DEFAULT_SETTINGS: JunkyardSettings = {
  taskFolder: "Junkyard/Tasks",
  backupFolder: "Junkyard/Backups",
  backupRetention: 7,
  reportsFolder: "Junkyard/Reports",

  githubToken: "",

  defaultPriority: 3,
  defaultDuration: 60,
  breakMinutes: 10,
  splitAroundLocks: true,

  weekStart: 1,
  showWeekends: true,
  laneMax: 5,
  laneMaxByWeekday: {},
  palette: DEFAULT_PALETTE,
  laneColors: {
    0: "#6c8ea0", 1: "#e07a5f", 2: "#f2cc8f", 3: "#81b29a", 4: "#3d85c6", 5: "#9b72cf", 6: "#e8a0bf",
  },
  laneColorOverrides: {},
  cardDescriptionLines: 2,
  laneDateFormat: "ddd D MMM",
  createdDateFormat: "D MMM YYYY",
  reportDateFormat: "ddd D MMM YYYY",
  priorityColors: { 1: "#d9534f", 2: "#f0ad4e", 3: "#5bc0de", 4: "#9e9e9e" },
  agenticColor: "#c9b458",
  showPriorityUpTo: 2,
  showCreatedDate: false,

  workingHours: { 0: null, 1: weekday, 2: weekday, 3: weekday, 4: weekday, 5: weekday, 6: null },
  locks: [],
  routines: [],
  timelineZoom: 60,

  graphTagColor: "",
  graphTaskColor: "",
  graphLinkOpacity: 0.35,
  graphColorByPriority: true,
};

export function mergeSettings(saved: Partial<JunkyardSettings> | null | undefined): JunkyardSettings {
  return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
}
