import * as Three from "three"
import { Node3D } from "./Node3D"

/** Shared Roblox-style Light API over a Three.js light. */
export abstract class Light<TLight extends Three.Light = Three.Light> extends Node3D<TLight> {
  get brightness(): number {
    return this.object.intensity
  }

  set brightness(value: number) {
    this.object.intensity = value
  }

  get color(): Three.Color {
    return this.object.color
  }

  set color(value: Three.Color) {
    this.object.color.copy(value)
  }

  get enabled(): boolean {
    return this.object.visible
  }

  set enabled(value: boolean) {
    this.object.visible = value
  }

  get shadows(): boolean {
    return this.object.castShadow
  }

  set shadows(value: boolean) {
    this.object.castShadow = value
  }
}
