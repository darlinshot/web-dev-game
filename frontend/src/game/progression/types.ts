/** Valid night numbers (1-5). */
export type NightNumber = 1 | 2 | 3 | 4 | 5;

/** Shift lifecycle states. */
export type ShiftState = "NotStarted" | "OpenHours" | "Closing" | "AwaitingEndShift" | "Completed";

/** Shift configuration. */
export interface ShiftConfig {
  /** Shift start time in hours (0-23). Default: 20 (8 PM). */
  startHour: number;
  /** Shift end time in hours (0-23). Default: 4 (4 AM). */
  endHour: number;
  /** Time scale multiplier (1.0 = real time). */
  timeScale: number;
}

/** Night configuration. */
export interface NightConfig {
  night: 1 | 2 | 3 | 4 | 5;
  displayName: string;
  tutorialObjectives?: any[];
  closingObjectives?: any[];
  storeUnlocks?: string[];
  allowStrangeCustomers: boolean;
  monsterProgression: {
    canAppear: boolean;
    maxProximity: number;
    canEnterStore: boolean;
    activelyHunts: boolean;
  };
  customerProgression: {
    canSpawn: boolean;
    canBeStrange: boolean;
    maxPerHour: number;
  };
}

/** Shift lifecycle event types. */
export type ShiftEventType =
  | "ShiftStarted"
  | "ShiftEnded"
  | "ClosingStarted"
  | "ShiftCompleted";

/** Shift lifecycle event payload. */
export interface ShiftEvent {
  type: "ShiftStarted" | "ShiftEnded" | "ClosingStarted" | "ShiftCompleted";
  night: 1 | 2 | 3 | 4 | 5;
  timestamp: number; // in-game seconds since shift start
}

/** Runtime shift state. */
export interface ShiftRuntimeState {
  /** Current night number. */
  night: 1 | 2 | 3 | 4 | 5;
  /** Current shift lifecycle state. */
  state: "NotStarted" | "OpenHours" | "Closing" | "AwaitingEndShift" | "Completed";
  /** In-game time since shift start (seconds). */
  elapsedSeconds: number;
  /** Current in-game hour (0-23). */
  currentHour: number;
  /** Current in-game minute (0-59). */
  currentMinute: number;
  /** Whether the shift has ended (completed or failed). */
  isEnded: boolean;
}

/** Night progression result. */
export interface NightProgressionResult {
  /** Whether the night was completed successfully. */
  completed: boolean;
  /** The night that was completed. */
  night: 1 | 2 | 3 | 4 | 5;
  /** Whether there's a next night available. */
  hasNextNight: boolean;
  /** The next night number, if available. */
  nextNight?: 1 | 2 | 3 | 4 | 5;
}