import * as Three from "three"
import { Light } from "../core/Light.ts"

export class PointLight extends Light<Three.PointLight> {
  constructor(name: string) {
    super(name, new Three.PointLight())
  }

  get range(): number { return this.object.distance }
  set range(value: number) { this.object.distance = value }
}
