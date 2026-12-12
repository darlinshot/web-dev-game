import { Node3D } from "../core/Node3D";

/** Interface for objects that can be interacted with. */
export interface Interactable {
  /** Returns whether interaction is currently possible. */
  canInteract(): boolean;
  /** Perform the interaction. */
  interact(): void;
  /** Get a description string for UI hints, or null. */
  getDescription(): string | null;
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

  constructor(name: string, options: InteractableNodeOptions) {
    super(name);
    this.description = options.description;
    this._canInteract = true;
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