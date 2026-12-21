/**
 * Pure objective/task progression logic for NIGHT SHIFT.
 *
 * This module intentionally has ZERO imports (not even from the engine core)
 * so it can be exercised directly by the Node test runner, which cannot
 * resolve extensionless engine imports. All state lives inside
 * {@link ObjectiveTracker}; the engine-facing wrapper is `ObjectiveManager`.
 */

/** Kinds of work task used on a night shift. */
export type ObjectiveTaskKind = "fuel" | "arrange";

/** Lifecycle of a single task within a night. */
export type ObjectiveStatus = "pending" | "active" | "completed";

/** Static definition of one task in a night's sequence. */
export interface ObjectiveDefinition {
  /** Unique id of this task (used as `taskId` by task interactables). */
  id: string;
  /** What kind of work this task is. */
  kind: ObjectiveTaskKind;
  /** Id of the world object this task applies to (e.g. `"pump-1"`). */
  targetId: string;
  /** How many accepted actions complete this task. */
  requiredCount: number;
  /** Short HUD title for the current task. */
  title: string;
  /** Longer HUD detail line for the current task. */
  detail: string;
}

/** Coarse, UI-facing snapshot of tracker progress. */
export interface ObjectiveSnapshot {
  /** Title of the current task, or `"All tasks complete"` when finished. */
  currentTitle: string;
  /** Detail line of the current task, or `""` when finished. */
  currentDetail: string;
  /** Accepted actions recorded against the current task. */
  currentProgress: number;
  /** Accepted actions required to complete the current task. */
  currentRequired: number;
  /** Number of tasks completed so far. */
  completedCount: number;
  /** Total number of tasks in the sequence. */
  totalCount: number;
  /** Whether every task in the sequence is complete. */
  allComplete: boolean;
}

/** Title shown in snapshots once every task is complete. */
const ALL_COMPLETE_TITLE = "All tasks complete";

/**
 * Sequential tracker for a night's tasks.
 *
 * Tasks run strictly in definition order: only the first incomplete task is
 * `"active"`, earlier ones are `"completed"` and later ones `"pending"`.
 * Actions are accepted only for the active task (matching both task id and
 * target id); every other action is rejected without changing state.
 */
export class ObjectiveTracker {
  private readonly definitions: readonly ObjectiveDefinition[];
  private progress: number[] = [];
  private statuses: ObjectiveStatus[] = [];
  private currentIndex = 0;

  constructor(definitions: readonly ObjectiveDefinition[]) {
    // Copy so later caller-side mutation of the array cannot rewrite history.
    this.definitions = definitions.slice();
    this.resetProgress();
  }

  /** Current UI-facing progress snapshot (a fresh object on every call). */
  getSnapshot(): ObjectiveSnapshot {
    const totalCount = this.definitions.length;
    const completedCount = this.statuses.filter((s) => s === "completed").length;
    const allComplete = totalCount === 0 || completedCount === totalCount;

    if (allComplete) {
      return {
        currentTitle: ALL_COMPLETE_TITLE,
        currentDetail: "",
        currentProgress: 0,
        currentRequired: 0,
        completedCount,
        totalCount,
        allComplete: true,
      };
    }

    const current = this.definitions[this.currentIndex];
    return {
      currentTitle: current.title,
      currentDetail: current.detail,
      currentProgress: this.progress[this.currentIndex],
      currentRequired: current.requiredCount,
      completedCount,
      totalCount,
      allComplete: false,
    };
  }

  /** Whether `(taskId, targetId)` identifies the currently active task. */
  isActiveTask(taskId: string, targetId: string): boolean {
    if (this.currentIndex >= this.definitions.length) return false;
    const current = this.definitions[this.currentIndex];
    return current.id === taskId && current.targetId === targetId;
  }

  /**
   * Record one unit of work against a task.
   *
   * Returns `true` (and counts the action) only when the task is the active
   * one; completing the required count finishes the task and activates the
   * next pending task. Rejected actions return `false` and change nothing.
   */
  recordTaskAction(taskId: string, targetId: string): boolean {
    if (!this.isActiveTask(taskId, targetId)) return false;

    const index = this.currentIndex;
    const required = Math.max(1, this.definitions[index].requiredCount);
    this.progress[index] = Math.min(required, this.progress[index] + 1);

    if (this.progress[index] >= required) {
      this.statuses[index] = "completed";
      this.currentIndex = index + 1;
      this.activateNextTask();
    }
    return true;
  }

  /** Reset every task to its initial progress/status. */
  restart(): void {
    this.resetProgress();
  }

  private resetProgress(): void {
    this.progress = this.definitions.map(() => 0);
    this.statuses = this.definitions.map(() => "pending");
    this.currentIndex = 0;
    this.activateNextTask();
  }

  /**
   * Mark the task at `currentIndex` active, skipping any task that requires
   * no work (`requiredCount <= 0`) by completing it immediately.
   */
  private activateNextTask(): void {
    while (this.currentIndex < this.definitions.length) {
      if (this.definitions[this.currentIndex].requiredCount <= 0) {
        this.statuses[this.currentIndex] = "completed";
        this.currentIndex += 1;
        continue;
      }
      this.statuses[this.currentIndex] = "active";
      return;
    }
  }
}

/**
 * Factory for Night One's deterministic task sequence:
 * fuel the car at pump 1, arrange shelf 1, then fuel the car at pump 2.
 */
export function createNightOneTaskDefinitions(): readonly ObjectiveDefinition[] {
  return [
    {
      id: "night1-fuel-pump-1",
      kind: "fuel",
      targetId: "pump-1",
      requiredCount: 1,
      title: "Fuel the car",
      detail: "Use pump 1 to fuel the waiting car.",
    },
    {
      id: "night1-arrange-shelf-l1",
      kind: "arrange",
      targetId: "shelf-l1",
      requiredCount: 3,
      title: "Arrange the shelf",
      detail: "Arrange the items on shelf 1.",
    },
    {
      id: "night1-fuel-pump-2",
      kind: "fuel",
      targetId: "pump-2",
      requiredCount: 1,
      title: "Fuel the car",
      detail: "Use pump 2 to fuel the waiting car.",
    },
  ];
}
