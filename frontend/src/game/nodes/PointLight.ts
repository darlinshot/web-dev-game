import * as Three from "three"
import { Light } from "@/game/core/Light"

/** Roblox-style point light: emits in all directions from its position. */
export class PointLight extends Light<Three.PointLight> {
  constructor(name: string) {
    super(name, new Three.PointLight())
  }

  get range(): number {
    return this.object.distance
  }

  set range(value: number) {
    this.object.distance = value
  }
}
