import * as THREE from "three";
import { Node } from "./core/Node.ts";
import { Signal } from "./core/Signal.ts";

/**
 * Raycast-based interaction system.
 *
 * Projects a ray from the camera and manages the current interactable target.
 * Enforces range limit, geometry obstruction, and nearest-wins priority.
 * Fires targetChanged only when the actual target changes.
 *
 * The constructor accepts an optional numeric range as first argument,
 * or an onTargetChange callback as first argument (for TestLevel compatibility).
 */
export class InteractionSystem extends Node {
  /** Maximum raycast distance. */
  range = 100;

  /** Fires when the target node changes (nearest wins). */
  targetChanged = new Signal<[node: Node | null]>();

  private _onTargetChange: ((description: string | null) => void) | null = null;
  private _raycaster = new THREE.Raycaster();
  private _target: Node | null = null;
  private _camera: THREE.Camera | null = null;
  private _scene: THREE.Scene | null = null;

  constructor(onTargetChange?: ((description: string | null) => void) | number) {
    super("InteractionSystem");
    if (typeof onTargetChange === "function") {
      this._onTargetChange = onTargetChange;
    } else {
      this.range = typeof onTargetChange === "number" ? onTargetChange : 100;
      this._onTargetChange = null;
    }
  }

  /** Attach to the camera and scene the system should query. */
  attach(camera: THREE.Camera, scene: THREE.Scene): void {
    this._camera = camera;
    this._scene = scene;
  }

  /** Remove the attachment and reset the target. */
  detach(): void {
    this._camera = null;
    this._scene = null;
    this._target = null;
    this.targetChanged.fire(null);
  }

  /** Call once per fixed update to probe for targets. */
  probe(): void {
    if (!this._camera || !this._scene) return;

    const { range } = this;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this._camera.quaternion);
    this._raycaster.set(this._camera.position, dir);
    this._raycaster.far = range;
    const intersects = this._raycaster.intersectObjects(this._scene.children, true);

    let nearest: Node | null = null;
    let nearestDist = range + 1;
    for (const hit of intersects) {
      const node = (hit.object as THREE.Object3D).userData.node as Node | undefined;
      if (!node) continue;
      if (hit.distance < nearestDist) {
        nearest = node;
        nearestDist = hit.distance;
      }
    }

    if (nearest !== this._target) {
      this._target = nearest;
      this.targetChanged.fire(nearest);
      if (this._onTargetChange) {
        const desc = nearest ? nearest.name : null;
        this._onTargetChange(desc);
      }
    }
  }
}