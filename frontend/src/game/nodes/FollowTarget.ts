import * as THREE from "three";
import { Node } from "../core/Node";
import { Node3D } from "../core/Node3D";

export interface FollowTargetOptions {
  /** World-space offset from the target position. */
  offset?: THREE.Vector3;
  /** Smoothing factor per second (higher = snappier). */
  sharpness?: number;
  /** Snap to the target each frame instead of smoothing (use for first-person eyes). */
  snap?: boolean;
  /** If set, the follower looks at this target each frame. */
  lookAtTarget?: Node3D | null;
}

/**
 * Behavior node that makes its parent Node3D smoothly follow a target Node3D.
 *
 * Kept as a node (composition) so cameras or other objects can reuse it
 * without inheriting follow logic.
 */
export class FollowTarget extends Node {
  target: Node3D | null;
  offset: THREE.Vector3;
  sharpness: number;
  snap: boolean;
  lookAtTarget: Node3D | null;
  private warned = false;
  private readonly tmpTargetPos = new THREE.Vector3();
  private readonly tmpDesired = new THREE.Vector3();

  constructor(name: string = "FollowTarget", target: Node3D | null = null, options: FollowTargetOptions = {}) {
    super(name);
    this.target = target;
    this.offset = options.offset?.clone() ?? new THREE.Vector3(0, 5, 8);
    this.sharpness = options.sharpness ?? 5;
    this.snap = options.snap ?? false;
    // Explicit `null` disables look-at; only `undefined` falls back to target.
    this.lookAtTarget = options.lookAtTarget === undefined ? target : options.lookAtTarget;
  }

  protected override onUpdate(dt: number): void {
    const parent = this.parent;
    if (!(parent instanceof Node3D)) {
      if (!this.warned) {
        console.warn(`FollowTarget "${this.name}" expects a Node3D parent, got ${parent?.name ?? "none"}.`);
        this.warned = true;
      }
      return;
    }
    if (!this.target || this.target.isDestroyed) return;

    this.target.getWorldPosition(this.tmpTargetPos);
    this.tmpDesired.copy(this.tmpTargetPos).add(this.offset);

    if (this.snap) {
      parent.position.copy(this.tmpDesired);
    } else {
      // Frame-rate-independent exponential smoothing.
      const t = 1 - Math.exp(-this.sharpness * dt);
      parent.position.lerp(this.tmpDesired, t);
    }

    if (this.lookAtTarget && !this.lookAtTarget.isDestroyed) {
      this.lookAtTarget.getWorldPosition(this.tmpTargetPos);
      parent.lookAt(this.tmpTargetPos);
    }
  }
}
