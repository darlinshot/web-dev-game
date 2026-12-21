import { Node } from "../core/Node.ts"
import { ObjectiveTracker } from "../objectives/objectiveTracker.ts"
import type { ObjectiveDefinition, ObjectiveSnapshot } from "../objectives/objectiveTracker.ts"

/** Engine wrapper around the pure ObjectiveTracker. */
export class ObjectiveManager extends Node {
  private readonly tracker: ObjectiveTracker
  private readonly onSnapshotChange: (snapshot: ObjectiveSnapshot) => void
  private announced = false

  constructor(
    definitions: readonly ObjectiveDefinition[],
    onSnapshotChange: (snapshot: ObjectiveSnapshot) => void,
  ) {
    super("ObjectiveManager")
    this.tracker = new ObjectiveTracker(definitions)
    this.onSnapshotChange = onSnapshotChange
  }

  protected override onParentChanged(): void {
    if (this.announced) return
    this.announced = true
    this.pushSnapshot()
  }

  isActiveTask(taskId: string, targetId: string): boolean {
    return this.tracker.isActiveTask(taskId, targetId)
  }

  recordTaskAction(taskId: string, targetId: string): boolean {
    const accepted = this.tracker.recordTaskAction(taskId, targetId)
    if (accepted) this.pushSnapshot()
    return accepted
  }

  restart(): void {
    this.tracker.restart()
    this.pushSnapshot()
  }

  getSnapshot(): ObjectiveSnapshot {
    return this.tracker.getSnapshot()
  }

  private pushSnapshot(): void {
    this.onSnapshotChange(this.tracker.getSnapshot())
  }
}
