import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import { BasePart } from "../core/BasePart.ts"

/** A unit cube scaled to size, with a matching Rapier cuboid body. */
export class BoxPart extends BasePart {
  private readonly geometry: Three.BoxGeometry
  private readonly material: Three.MeshLambertMaterial

  constructor(name: string, size: [number, number, number], color: number, anchored: boolean = true) {
    const geometry = new Three.BoxGeometry(1, 1, 1)
    const material = new Three.MeshLambertMaterial({ color })
    super(name, new Three.Mesh(geometry, material))
    this.geometry = geometry
    this.material = material
    this.size.set(size[0], size[1], size[2])
    this.scale.copy(this.size)
    this.anchored = !anchored
    this.anchored = anchored
  }

  protected override onUpdate(dt: number): void {
    super.onUpdate(dt)
    super.onFixedUpdate(0)
  }

  protected override createColliderDesc(): RAPIER.ColliderDesc {
    const size = this.size
    return RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
      .setFriction(0.9)
      .setDensity(1.2)
  }

  protected override onDestroy(): void {
    this.geometry.dispose()
    this.material.dispose()
    super.onDestroy()
  }
}
