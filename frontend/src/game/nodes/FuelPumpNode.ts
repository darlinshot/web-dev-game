import * as THREE from "three";
import type { InteractableNodeOptions } from "./Interactable.ts";
import { InteractableNode } from "./Interactable.ts";
import { MeshNode } from "./MeshNode.ts";
import type { ObjectiveManager } from "./ObjectiveManager.ts";

/** Options for FuelPumpNode. */
export interface FuelPumpNodeOptions extends InteractableNodeOptions {
  /** Id of the objective task this pump serves (definition id). */
  taskId: string;
  /** Target id of the objective task this pump serves (e.g. `"pump-1"`). */
  targetId: string;
  /**
   * Objective manager to advance on completion, or `null` for free-play
   * mode where the pump always fuels and reports to no task.
   */
  objectiveManager: ObjectiveManager | null;
  /** Pump body color. Default: 0xcc3333. */
  color?: number;
}

/** Fueling lifecycle: `idle -> fueling -> done` (terminal). */
export type FuelPumpState = "idle" | "fueling" | "done";

/** Seconds of fueling between starting the pump and completing the task. */
export const FUEL_DURATION_S = 2.0;

/** Indicator color while idle (grey). */
const INDICATOR_IDLE_COLOR = 0x888888;
/** Indicator color while fueling (amber). */
const INDICATOR_FUELING_COLOR = 0xffaa00;
/** Indicator color once fueled (green). */
const INDICATOR_DONE_COLOR = 0x00ff00;

/**
 * Greybox fuel pump interactable.
 *
 * State machine: `idle -> fueling -> done`.
 * - Interacting while idle starts fueling only when the pump serves the
 *   currently active objective task (or always, in null-manager free-play).
 * - Fueling advances on the fixed timestep; after {@link FUEL_DURATION_S}
 *   seconds the pump is done and reports the completed action to the
 *   objective manager exactly once (guarded by the state transition).
 */
export class FuelPumpNode extends InteractableNode {
  private _state: FuelPumpState = "idle";
  private fuelTimer = 0;
  private readonly taskId: string;
  private readonly targetId: string;
  private readonly objectiveManager: ObjectiveManager | null;
  private readonly indicatorMesh: MeshNode;

  constructor(name: string, options: FuelPumpNodeOptions) {
    super(name, { description: options.description });
    this.taskId = options.taskId;
    this.targetId = options.targetId;
    this.objectiveManager = options.objectiveManager;

    // Pump body visual (greybox primitive).
    const bodyMesh = new MeshNode(
      "PumpBody",
      new THREE.BoxGeometry(0.6, 1.4, 0.4),
      new THREE.MeshStandardMaterial({ color: options.color ?? 0xcc3333 }),
      { castShadow: true, receiveShadow: true, ownsResources: true },
    );
    bodyMesh.position.y = 0.7;
    this.addChild(bodyMesh);

    // Indicator sphere on top of the pump; grey -> amber -> green.
    this.indicatorMesh = new MeshNode(
      "Indicator",
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: INDICATOR_IDLE_COLOR }),
      { ownsResources: true },
    );
    this.indicatorMesh.position.set(0, 1.55, 0);
    this.addChild(this.indicatorMesh);
  }

  /** Current fueling state. */
  get state(): FuelPumpState {
    return this._state;
  }

  /** Whether fueling is in progress. */
  get isFueling(): boolean {
    return this._state === "fueling";
  }

  /** Whether fueling has completed. */
  get isDone(): boolean {
    return this._state === "done";
  }

  /** Interactable interface: interaction is always possible. */
  override canInteract(): boolean {
    return true;
  }

  /**
   * Interactable interface: start fueling from idle, but only when this
   * pump serves the active task (always allowed in null-manager free-play).
   */
  override interact(): void {
    if (this._state !== "idle") return;
    if (
      this.objectiveManager !== null &&
      !this.objectiveManager.isActiveTask(this.taskId, this.targetId)
    ) {
      return;
    }
    this._state = "fueling";
    this.fuelTimer = 0;
    this.updateIndicator();
  }

  /** Interactable interface: description reflecting the current state. */
  override getDescription(): string | null {
    if (this._state === "fueling") return "Fueling…";
    if (this._state === "done") return "Car fueled";
    if (this.objectiveManager === null) return "Fuel the car";
    return this.objectiveManager.isActiveTask(this.taskId, this.targetId)
      ? "Fuel the car"
      : "Fuel pump — no one waiting";
  }

  protected override onFixedUpdate(dt: number): void {
    super.onFixedUpdate(dt);
    if (this._state !== "fueling") return;

    this.fuelTimer += dt;
    if (this.fuelTimer < FUEL_DURATION_S) return;

    // Transition first so the task action is reported exactly once, even
    // if onFixedUpdate keeps running afterwards.
    this._state = "done";
    this.updateIndicator();
    this.objectiveManager?.recordTaskAction(this.taskId, this.targetId);
  }

  private updateIndicator(): void {
    const material = this.indicatorMesh.mesh.material;
    if (!(material instanceof THREE.MeshBasicMaterial)) return;
    if (this._state === "fueling") {
      material.color.set(INDICATOR_FUELING_COLOR);
    } else if (this._state === "done") {
      material.color.set(INDICATOR_DONE_COLOR);
    } else {
      material.color.set(INDICATOR_IDLE_COLOR);
    }
  }
}
