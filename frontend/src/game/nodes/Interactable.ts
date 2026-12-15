import { Node3D } from "../core/Node3D";

/** Interface for objects that can be interacted with. */
export interface Interactable {
  /** Returns whether interaction is currently possible. */
  canInteract(): boolean;
  /** Perform the interaction. */
  interact(): void;
  /** Get a description string for UI hints, or null. */
  getDescription(): string | null;
  /** Get the collision handle(s) owned by this interactable, if any. */
  getCollisionHandles(): readonly number[];
}

/** Options for creating an InteractableNode. */
export interface InteractableNodeOptions {
  /** Description shown in UI when this is the current target. */
  description: string;
}

/** A Node3D that implements the Interactable interface and registers itself in the "interactables" group. */
export class InteractableNode extends Node3D implements Interactable {
  readonly description: string;
  private _canInteract: boolean;
  private _collisionHandles: number[] = [];

  constructor(name: string, options: InteractableNodeOptions) {
    super(name);
    this.description = options.description;
    this._canInteract = true;
  }

  /** Register a collision handle owned by this interactable. */
  registerCollisionHandle(handle: number): void {
    if (!this._collisionHandles.includes(handle)) {
      this._collisionHandles.push(handle);
    }
  }

  /** Unregister a collision handle. */
  unregisterCollisionHandle(handle: number): void {
    const index = this._collisionHandles.indexOf(handle);
    if (index >= 0) {
      this._collisionHandles.splice(index, 1);
    }
  }

  /** Get all collision handles owned by this interactable. */
  getCollisionHandles(): readonly number[] {
    return this._collisionHandles;
  }

  /** Check if this interactable owns a specific collision handle. */
  ownsCollisionHandle(handle: number): boolean {
    return this._collisionHandles.includes(handle);
  }

  /** Perform the interaction. Subclasses should override to define behavior. */
  interact(): void {
    // Default no-op; subclasses override.
  }

  /** Returns whether interaction is currently possible. */
  canInteract(): boolean {
    return this._canInteract;
  }

  /** Get a description string for UI hints. */
  getDescription(): string | null {
    return this.description ? this.description : null;
  }

  override onReady(): void {
    super.onReady();
    this.addToGroup("interactables");
  }

  override onExit(): void {
    super.onExit();
    this.removeFromGroup("interactables");
  }
}