import { NIGHT_CONFIGS_MAP, getNightConfig } from "./NightConfigs.ts";

/**
 * Manages night progression and shift lifecycle.
 *
 * This is a pure logic class with no engine dependencies, making it fully testable.
 * The engine-facing wrapper will integrate with SceneTree's Time service.
 */
export class NightProgression {
  private _currentNight: 1 | 2 | 3 | 4 | 5 = 1;
  private _shiftState: "NotStarted" | "OpenHours" | "Closing" | "AwaitingEndShift" | "Completed" = "NotStarted";
  private _shiftStartTime = 0; // in-game seconds since runtime start
  private _isShiftActive = false;

  constructor() {}

  /** Get the current night configuration. */
  getCurrentNightConfig() {
    return getNightConfig(this._currentNight);
  }

  /** Get a specific night configuration. */
  getNightConfig(night: number) {
    return NIGHT_CONFIGS_MAP.get(night) ?? this._createDefaultNightConfig(night as 1 | 2 | 3 | 4 | 5);
  }

  /** Get all night configurations. */
  getAllNightConfigs() {
    const configs: any[] = [];
    for (let n = 1; n <= 5; n++) {
      configs.push(this.getNightConfig(n));
    }
    return configs;
  }

  /** Create a default night configuration. */
  private _createDefaultNightConfig(night: 1 | 2 | 3 | 4 | 5) {
    return {
      night,
      displayName: `Night ${night}`,
      allowStrangeCustomers: night >= 2,
      monsterProgression: {
        canAppear: night >= 2,
        maxProximity: Math.min(0.2 * night, 1.0),
        canEnterStore: night >= 4,
        activelyHunts: night >= 4,
      },
      customerProgression: {
        canSpawn: night >= 2,
        canBeStrange: night >= 2,
        maxPerHour: night >= 3 ? 3 : night >= 2 ? 1 : 0,
      },
    };
  }

  /** Get the current night number. */
  getCurrentNight(): 1 | 2 | 3 | 4 | 5 {
    return this._currentNight;
  }

  /** Get the current shift state. */
  getShiftState(): "NotStarted" | "OpenHours" | "Closing" | "AwaitingEndShift" | "Completed" {
    return this._shiftState;
  }

  /** Check if the shift is currently active (not completed). */
  isShiftActive(): boolean {
    return this._isShiftActive;
  }

  /** Get the shift start time (in-game seconds since runtime start). */
  getShiftStartTime(): number {
    return this._shiftStartTime;
  }

  /** Get the shift elapsed time in seconds. */
  getShiftElapsedSeconds(): number {
    return this._isShiftActive ? (this._getRuntimeSeconds() - this._shiftStartTime) : 0;
  }

  /** Get current in-game hour (0-23). */
  getCurrentHour(): number {
    const totalMinutes = this._getShiftTimeOfDayMinutes();
    return Math.floor(totalMinutes / 60) % 24;
  }

  /** Get current in-game minute (0-59). */
  getCurrentMinute(): number {
    const totalMinutes = this._getShiftTimeOfDayMinutes();
    return Math.floor(totalMinutes) % 60;
  }

  /** Get current shift time as formatted string (HH:MM). */
  getTimeString(): string {
    const hour = this.getCurrentHour().toString().padStart(2, "0");
    const minute = this.getCurrentMinute().toString().padStart(2, "0");
    return `${hour}:${minute}`;
  }

  /** Get shift time of day in minutes since midnight. */
  private _getShiftTimeOfDayMinutes(): number {
    const shiftElapsedMinutes = this.getShiftElapsedSeconds() / 60;
    const startMinutes = 20 * 60; // 20:00 = 1200 minutes
    return startMinutes + shiftElapsedMinutes;
  }

  /** Get runtime seconds (placeholder - should be connected to Time service). */
  private _getRuntimeSeconds(): number {
    // This will be overridden by the engine integration
    return Date.now() / 1000;
  }

  /** Update the shift state based on elapsed time. */
  update(_dt: number): void {
    if (!this._isShiftActive) return;

    if (this._shiftState === "OpenHours" && this.getCurrentHour() >= 4) {
      this._transitionToClosing();
    }
  }

  /** Transition to Closing state (04:00 reached). */
  private _transitionToClosing(): void {
    this._shiftState = "Closing";
  }

  /** Start a new shift for the current night. */
  startShift(): void {
    if (this._isShiftActive) return;

    this._shiftState = "OpenHours";
    this._shiftStartTime = Date.now() / 1000;
    this._isShiftActive = true;
  }

  /** Pause the shift clock (e.g., when paused menu is open). */
  pauseShift(): void {
    // Handled by SceneTree pause
  }

  /** Resume the shift clock. */
  resumeShift(): void {
    // Handled by SceneTree resume
  }

  /** Mark shift as awaiting end shift action. */
  enterAwaitingEndShift(): void {
    if (this._shiftState === "Closing") {
      this._shiftState = "AwaitingEndShift";
    }
  }

  /** Check if End Shift is available. */
  canEndShift(): boolean {
    // In Closing state, End Shift is available if no mandatory objectives remain
    // For now, we consider it available if all tasks are complete or no mandatory closing objectives
    return true;
  }

  /** Complete the current shift/night. */
  completeShift(): { completed: boolean; night: 1 | 2 | 3 | 4 | 5; hasNextNight: boolean; nextNight?: 1 | 2 | 3 | 4 | 5 } {
    return {
      completed: true,
      night: this._currentNight,
      hasNextNight: this._currentNight < 5,
      nextNight: this._currentNight < 5 ? (this._currentNight + 1) as 1 | 2 | 3 | 4 | 5 : undefined,
    };
  }

  /** Advance to the next night. */
  advanceNight(): boolean {
    if (this._currentNight >= 5) return false;
    this._currentNight++;
    return true;
  }

  /** Set a specific night (for testing/debugging). */
  setNight(night: 1 | 2 | 3 | 4 | 5): void {
    if (night < 1 || night > 5) throw new Error("Night must be between 1 and 5");
    this._currentNight = night;
  }

  /** Reset the progression to Night 1. */
  reset(): void {
    this._currentNight = 1;
  }

  /** Get the current runtime state for UI. */
  getRuntimeState() {
    return {
      night: this._currentNight,
      state: this._shiftState,
      elapsedSeconds: 0,
      currentHour: this.getCurrentHour(),
      currentMinute: this.getCurrentMinute(),
      isEnded: false,
    };
  }

  /** Check if the current night has tutorial objectives. */
  hasTutorialObjectives(): boolean {
    return false;
  }

  /** Get tutorial objectives for the current night. */
  getTutorialObjectives(): any[] {
    return [];
  }

  /** Get closing objectives for the current night. */
  getClosingObjectives(): any[] {
    return [];
  }

  /** Check if strange customers are allowed this night. */
  areStrangeCustomersAllowed(): boolean {
    return true;
  }

  /** Get monster progression data for the current night. */
  getMonsterProgression() {
    return {
      canAppear: false,
      maxProximity: 0,
      canEnterStore: false,
      activelyHunts: false,
    };
  }

  /** Get customer progression data for the current night. */
  getCustomerProgression() {
    return {
      canSpawn: false,
      canBeStrange: false,
      maxPerHour: 0,
    };
  }
}