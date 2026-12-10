import { Node } from "../core/Node";
import { Node3D } from "../core/Node3D";

export type SpinAxis = "x" | "y" | "z";

/**
 * Behavior node that rotates its parent Node3D each frame.
 *
 * This demonstrates composition: behavior can be attached as a child node
 * instead of being baked into a specific subclass.
 */
export class Spin extends Node {
  axis: SpinAxis;
  /** Radians per second. */
  speed: number;
  private warned = false;

  constructor(name: string = "Spin", axis: SpinAxis = "y", speed: number = 1) {
    super(name);
    this.axis = axis;
    this.speed = speed;
  }

  protected override onUpdate(dt: number): void {
    const parent = this.parent;
    if (!(parent instanceof Node3D)) {
      if (!this.warned) {
        console.warn(`Spin "${this.name}" expects a Node3D parent, got ${parent?.name ?? "none"}.`);
        this.warned = true;
      }
      return;
    }
    parent.rotation[this.axis] += this.speed * dt;
  }
}
