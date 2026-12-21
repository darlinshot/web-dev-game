import * as THREE from "three";
import type { InteractableNodeOptions } from "./Interactable.ts";
import { InteractableNode } from "./Interactable.ts";
import { MeshNode } from "./MeshNode.ts";
import type { ObjectiveManager } from "./ObjectiveManager.ts";

/** Options for ShelfNode. */
export interface ShelfNodeOptions extends InteractableNodeOptions {
  /** Id of the objective task this shelf serves (definition id). */
  taskId: string;
  /** Target id of the objective task this shelf serves (e.g. `"shelf-1"`). */
  targetId: string;
  /**
   * Objective manager to advance per arranged item, or `null` for
   * free-play mode where items can always be arranged.
   */
  objectiveManager: ObjectiveManager | null;
  /** Number of small items sitting on the shelf. */
  itemCount: number;
  /** Shelf body color. Default: 0x8a6d4b. */
  color?: number;
}

/** Minimum seconds between arranging two items. */
export const ARRANGE_COOLDOWN_S = 0.3;

/** Color an item turns once it has been arranged neatly. */
const ARRANGED_ITEM_COLOR = 0x00ff00;

/** Horizontal spacing between neighboring shelf items. */
const ITEM_SPACING = 0.45;
/** Shelf-local Y of neatly arranged items (sitting on top of the shelf box). */
const ITEM_Y = 1.34;
/** Deterministic tilt applied to unarranged items (radians, alternating). */
const ITEM_TILT = 0.35;
/** Deterministic sideways offset applied to unarranged items. */
const ITEM_OFFSET = 0.07;

/**
 * Greybox store shelf interactable.
 *
 * Items start tilted/offset on top of the shelf box. Each accepted
 * interaction snaps the next item into its neat slot (upright, on-grid,
 * green), increments {@link arrangedCount}, and reports one action to the
 * objective manager. Interactions are gated by the active-task check
 * (always allowed in null-manager free-play) and a short cooldown, and
 * stop once every item is arranged.
 */
export class ShelfNode extends InteractableNode {
  /** Total number of items on this shelf. */
  readonly itemCount: number;

  private _arrangedCount = 0;
  private cooldownRemaining = 0;
  private readonly taskId: string;
  private readonly targetId: string;
  private readonly objectiveManager: ObjectiveManager | null;
  private readonly itemMeshes: MeshNode[] = [];
  private readonly neatPositions: THREE.Vector3[] = [];

  constructor(name: string, options: ShelfNodeOptions) {
    super(name, { description: options.description });
    this.taskId = options.taskId;
    this.targetId = options.targetId;
    this.objectiveManager = options.objectiveManager;
    this.itemCount = Math.max(0, Math.floor(options.itemCount));

    const shelfColor = options.color ?? 0x8a6d4b;
    const itemColor = options.color ?? 0xcfc4a5;

    // Shelf body visual (greybox primitive).
    const shelfMesh = new MeshNode(
      "ShelfBody",
      new THREE.BoxGeometry(2, 1.2, 0.5),
      new THREE.MeshStandardMaterial({ color: shelfColor }),
      { castShadow: true, receiveShadow: true, ownsResources: true },
    );
    shelfMesh.position.y = 0.6;
    this.addChild(shelfMesh);

    // Items start tilted/offset; each snaps to its neat slot when arranged.
    for (let i = 0; i < this.itemCount; i += 1) {
      const neatX = (i - (this.itemCount - 1) / 2) * ITEM_SPACING;
      const neat = new THREE.Vector3(neatX, ITEM_Y, 0);
      this.neatPositions.push(neat);

      const itemMesh = MeshNode.box([0.28, 0.28, 0.28], itemColor, {
        castShadow: true,
        receiveShadow: true,
      });
      itemMesh.name = `Item${i + 1}`;
      const direction = i % 2 === 0 ? 1 : -1;
      itemMesh.position.set(neatX + direction * ITEM_OFFSET, ITEM_Y + 0.06, 0.05);
      itemMesh.rotation.z = direction * ITEM_TILT;
      this.itemMeshes.push(itemMesh);
      this.addChild(itemMesh);
    }
  }

  /** Number of items arranged so far. */
  get arrangedCount(): number {
    return this._arrangedCount;
  }

  /** Whether every item on this shelf has been arranged. */
  get isComplete(): boolean {
    return this._arrangedCount >= this.itemCount;
  }

  /** Interactable interface: interaction is always possible. */
  override canInteract(): boolean {
    return true;
  }

  /**
   * Interactable interface: arrange the next item when this shelf serves
   * the active task (or in null-manager free-play), the cooldown has
   * expired, and items remain.
   */
  override interact(): void {
    if (this._arrangedCount >= this.itemCount) return;
    if (this.cooldownRemaining > 0) return;
    if (
      this.objectiveManager !== null &&
      !this.objectiveManager.isActiveTask(this.taskId, this.targetId)
    ) {
      return;
    }

    this.snapItem(this._arrangedCount);
    this._arrangedCount += 1;
    this.cooldownRemaining = ARRANGE_COOLDOWN_S;
    this.objectiveManager?.recordTaskAction(this.taskId, this.targetId);
  }

  /** Interactable interface: description reflecting progress/task state. */
  override getDescription(): string | null {
    if (this._arrangedCount >= this.itemCount) return "Shelf arranged";
    if (this.objectiveManager === null) {
      return `Arrange shelf items (${this._arrangedCount}/${this.itemCount})`;
    }
    return this.objectiveManager.isActiveTask(this.taskId, this.targetId)
      ? `Arrange shelf items (${this._arrangedCount}/${this.itemCount})`
      : "Store shelf";
  }

  protected override onFixedUpdate(dt: number): void {
    super.onFixedUpdate(dt);
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }
  }

  /** Snap one item into its neat slot and recolor it green. */
  private snapItem(index: number): void {
    const itemMesh = this.itemMeshes[index];
    const neat = this.neatPositions[index];
    if (!itemMesh || !neat) return;

    itemMesh.position.copy(neat);
    itemMesh.rotation.set(0, 0, 0);
    const material = itemMesh.mesh.material;
    if (material instanceof THREE.MeshStandardMaterial) {
      material.color.set(ARRANGED_ITEM_COLOR);
    }
  }
}
