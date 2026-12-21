import * as THREE from "three";
import type { InteractableNodeOptions } from "./Interactable.ts";
import { InteractableNode } from "./Interactable.ts";
import { MeshNode } from "./MeshNode.ts";
import { DoorCollider } from "./ColliderNodes.ts";

/** Options for DoorNode. */
export interface DoorNodeOptions extends InteractableNodeOptions {
  /** Half width of the door in the X direction. Default: 1. */
  halfWidth?: number;
  /** Half depth of the door in the Z direction. Default: 0.5. */
  halfDepth?: number;
  /** Door color. Default: 0x8b4513 (brown). */
  color?: number;
  /** Start the door in the open state. Default: false. */
  startsOpen?: boolean;
}

/** Time (seconds) the door swing animation takes. */
const DOOR_ROTATE_TIME = 0.5;
/** Door rotation (radians) when open: 90 degrees. */
const DOOR_OPEN_ANGLE = -Math.PI / 2;
/** Door rotation (radians) when closed: 0. */
const DOOR_CLOSED_ANGLE = 0;

/** A greybox door that toggles a Rapier collider between blocking and sensor. */
export class DoorNode extends InteractableNode {
  private _isOpen = false;
  private readonly doorCollider: DoorCollider;
  private readonly halfWidth: number;
  private readonly halfDepth: number;
  private readonly _collisionDepth: number;
  private readonly doorMesh: MeshNode;
  private doorAngle = DOOR_CLOSED_ANGLE;
  private doorTargetAngle = DOOR_CLOSED_ANGLE;
  private readonly startsOpen: boolean;

  constructor(name: string, options: DoorNodeOptions) {
    super(name, { description: options.description ?? "Door" });
    this.halfWidth = options.halfWidth ?? 1;
    this.halfDepth = options.halfDepth ?? 0.5;
    this.startsOpen = options.startsOpen ?? false;
    this._collisionDepth = this.halfDepth * 2 + 0.5;

    this.doorMesh = new MeshNode(
      "DoorMesh",
      new THREE.BoxGeometry(this.halfWidth * 2, 2.2, this.halfDepth * 2),
      new THREE.MeshStandardMaterial({ color: options.color ?? 0x8b4513 }),
      { castShadow: true, receiveShadow: true, ownsResources: true },
    );
    this.doorMesh.position.y = 1.1;
    this.addChild(this.doorMesh);

    this.doorCollider = new DoorCollider(
      "DoorCollider",
      this.halfWidth * 2,
      2.2,
      this._collisionDepth,
    );
    this.doorCollider.position.y = 1.1;
    this.addChild(this.doorCollider);
  }

  protected override onReady(): void {
    super.onReady();
    const handle = this.doorCollider.colliderHandle;
    if (handle !== null) this.registerCollisionHandle(handle);
    if (this.startsOpen) {
      this._isOpen = true;
      this.doorAngle = DOOR_OPEN_ANGLE;
      this.doorTargetAngle = DOOR_OPEN_ANGLE;
      this.doorMesh.rotation.y = DOOR_OPEN_ANGLE;
      this.doorCollider.canCollide = false;
    }
  }

  get isOpen(): boolean { return this._isOpen }

  override canInteract(): boolean { return true }

  override interact(): void { this.toggle() }

  override getDescription(): string | null {
    return this._isOpen ? "Close door" : "Open door";
  }

  /** Legacy alias for {@link interact}. */
  onInteract(): void { this.toggle() }

  toggle(): void {
    if (this._isOpen) this.close();
    else this.open();
  }

  open(): void {
    if (this._isOpen) return;
    this._isOpen = true;
    this.doorCollider.canCollide = false;
    this.doorTargetAngle = DOOR_OPEN_ANGLE;
  }

  close(): void {
    if (!this._isOpen) return;
    this._isOpen = false;
    this.doorCollider.canCollide = true;
    this.doorTargetAngle = DOOR_CLOSED_ANGLE;
  }

  protected override onUpdate(dt: number): void {
    super.onUpdate(dt);
    if (this.doorAngle !== this.doorTargetAngle) {
      const step = Math.min(1, dt / DOOR_ROTATE_TIME);
      this.doorAngle += (this.doorTargetAngle - this.doorAngle) * step;
    }
    this.doorMesh.rotation.y = this.doorAngle;
  }

  /** Kept for compatibility with older level code; the Rapier body follows the node. */
  updateCollision(): void {}
}
