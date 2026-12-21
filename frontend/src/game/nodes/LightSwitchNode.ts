import * as THREE from "three";
import type { InteractableNodeOptions } from "./Interactable.ts";
import { InteractableNode } from "./Interactable.ts";
import { LightNode } from "./LightNode.ts";
import { MeshNode } from "./MeshNode.ts";

/** Options for LightSwitchNode. */
export interface LightSwitchNodeOptions extends InteractableNodeOptions {
  /** The LightNode (or raw light) controlled by this switch. */
  light: LightNode | THREE.Light;
  /** Switch base color. Default: 0x333333. */
  color?: number;
}

/** Default light intensity used when the provided light has none. */
const DEFAULT_LIGHT_INTENSITY = 2;

/**
 * LightSwitchNode — an interactable switch that toggles a LightNode on/off.
 *
 * State machine: off <-> on.
 * - The controlled light is a child LightNode (when a LightNode is given).
 * - Toggling sets the light's visibility and intensity.
 * - A small indicator mesh on the switch changes color with the state.
 */
export class LightSwitchNode extends InteractableNode {
  private _isOn = false;
  private readonly lightSource: LightNode | THREE.Light;
  private readonly switchMesh: MeshNode;
  private readonly indicatorMesh: MeshNode;
  private onIntensity: number;

  constructor(name: string, options: LightSwitchNodeOptions) {
    super(name, { description: options.description ?? "Light switch" });
    this.lightSource = options.light;
    // If a LightNode is provided, make it a child of this switch.
    if (this.lightSource instanceof LightNode) {
      this.addChild(this.lightSource);
    }
    const lightObject = this.resolveLightObject();
    this.onIntensity = lightObject.intensity > 0 ? lightObject.intensity : DEFAULT_LIGHT_INTENSITY;

    // Switch base visual
    this.switchMesh = new MeshNode(
      "SwitchBase",
      new THREE.BoxGeometry(0.3, 0.6, 0.3),
      new THREE.MeshStandardMaterial({ color: options.color ?? 0x333333 }),
      { castShadow: true, receiveShadow: true, ownsResources: true },
    );
    this.switchMesh.position.y = 0.3;
    this.addChild(this.switchMesh);

    // Indicator mesh on the switch; its color reflects the on/off state.
    this.indicatorMesh = new MeshNode(
      "SwitchIndicator",
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x444444 }),
      { ownsResources: true },
    );
    this.indicatorMesh.position.set(0, 0.7, 0.15);
    this.addChild(this.indicatorMesh);

    // Start off: the controlled light is hidden with zero intensity.
    this.applyLight(false);
    this.updateVisuals();
  }

  /** Current on/off state. */
  get isOn(): boolean {
    return this._isOn;
  }

  /** Interactable interface: interaction is always possible. */
  override canInteract(): boolean {
    return true;
  }

  /** Interactable interface: toggle the light state. */
  override interact(): void {
    this.toggle();
  }

  /** Interactable interface: description for UI hints. */
  override getDescription(): string | null {
    return this._isOn ? "Turn off light" : "Turn on light";
  }

  /** Legacy alias for {@link interact}. */
  onInteract(): void {
    this.toggle();
  }

  /** Toggle the light on/off. */
  toggle(): void {
    this._isOn = !this._isOn;
    this.applyLight(this._isOn);
    this.updateVisuals();
  }

  /** Explicitly turn on. */
  turnOn(): void {
    if (this._isOn) return;
    this._isOn = true;
    this.applyLight(true);
    this.updateVisuals();
  }

  /** Explicitly turn off. */
  turnOff(): void {
    if (!this._isOn) return;
    this._isOn = false;
    this.applyLight(false);
    this.updateVisuals();
  }

  /** Resolve the underlying THREE.Light for the provided light source. */
  private resolveLightObject(): THREE.Light {
    return this.lightSource instanceof LightNode ? this.lightSource.light : this.lightSource;
  }

  /** Set the controlled light's visibility and intensity. */
  private applyLight(on: boolean): void {
    const lightObject = this.resolveLightObject();
    lightObject.visible = on;
    lightObject.intensity = on ? this.onIntensity : 0;
  }

  private updateVisuals(): void {
    const material = this.indicatorMesh.mesh.material;
    if (material instanceof THREE.MeshBasicMaterial) {
      // The indicator mesh changes color with the switch state.
      material.color.set(this._isOn ? 0x00ff00 : 0x444444);
    }
  }
}
