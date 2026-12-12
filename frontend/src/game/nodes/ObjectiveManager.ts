import { Node } from "../core/Node";
import { ObjectiveTracker } from "../objectives/objectiveTracker";
import type {
  ObjectiveDefinition,
  ObjectiveSnapshot,
} from "../objectives/objectiveTracker";

/**
 * Engine wrapper around the pure {@link ObjectiveTracker}.
 *
 * Owns the night's task sequence inside the node tree and pushes coarse
 * {@link ObjectiveSnapshot}s to a callback (initial snapshot on ready, then
 * one per accepted task action / restart). Task interactables query and
 * advance progress through direct method calls only.
 */
export class ObjectiveManager extends Node {
  private readonly tracker: ObjectiveTracker;
  private readonly onSnapshotChange: (s: ObjectiveSnapshot) => void;

  constructor(
    definitions: readonly ObjectiveDefinition[],
    onSnapshotChange: (s: ObjectiveSnapshot) => void,
  ) {
    super("ObjectiveManager");
    this.tracker = new ObjectiveTracker(definitions);
    this.onSnapshotChange = onSnapshotChange;
  }

  protected override onReady(): void {
    super.onReady();
    this.pushSnapshot();
  }

  /** Whether `(taskId, targetId)` identifies the currently active task. */
  isActiveTask(taskId: string, targetId: string): boolean {
    return this.tracker.isActiveTask(taskId, targetId);
  }

  /**
   * Record one unit of work against a task. Pushes a fresh snapshot only
   * when the action was accepted (i.e. progress actually changed).
   */
  recordTaskAction(taskId: string, targetId: string): boolean {
    const accepted = this.tracker.recordTaskAction(taskId, targetId);
    if (accepted) {
      this.pushSnapshot();
    }
    return accepted;
  }

  /** Reset the task sequence and push the resulting snapshot. */
  restart(): void {
    this.tracker.restart();
    this.pushSnapshot();
  }

  /** Current UI-facing progress snapshot. */
  getSnapshot(): ObjectiveSnapshot {
    return this.tracker.getSnapshot();
  }

  private pushSnapshot(): void {
    this.onSnapshotChange(this.tracker.getSnapshot());
  }
}
