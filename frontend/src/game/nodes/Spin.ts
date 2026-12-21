import { Node } from "../core/Node.ts"
import { Node3D } from "../core/Node3D.ts"

export type SpinAxis = "x" | "y" | "z"

/** Behavior node that rotates its Node3D parent each frame. */
export class Spin extends Node {
  axis: SpinAxis
  speed: number
  private warned = false

  constructor(name: string = "Spin", axis: SpinAxis = "y", speed: number = 1) {
    super(name)
    this.axis = axis
    this.speed = speed
  }

  protected override onUpdate(dt: number): void {
    const parent = this.parent
    if (!(parent instanceof Node3D)) {
      if (!this.warned) {
        console.warn(`Spin "${this.name}" expects a Node3D parent, got ${parent?.name ?? "none"}.`)
        this.warned = true
      }
      return
    }
    parent.rotation[this.axis] += this.speed * dt
  }
}
