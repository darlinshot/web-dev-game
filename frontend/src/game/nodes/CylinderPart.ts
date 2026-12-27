import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import { BasePart } from "@/game/core/BasePart"

/** A faceted barrel: size is [diameter, height, diameter]. */
export class CylinderPart extends BasePart {
  private readonly geometry: Three.CylinderGeometry
  private readonly material: Three.MeshLambertMaterial

  constructor(
    name: string,
    size: [number, number, number],
    color: number,
    anchored: boolean = false,
  ) {
    const geometry = new Three.CylinderGeometry(0.5, 0.5, 1, 12)
    const material = new Three.MeshLambertMaterial({ color, flatShading: true })
    super(name, new Three.Mesh(geometry, material))

    this.geometry = geometry
    this.material = material
    this.size.set(size[0], size[1], size[2])
    this.scale.copy(this.size)
    this.anchored = !anchored
    this.anchored = anchored
  }

  protected override onParentChanged(): void {
    super.onParentChanged()
    super.onFixedUpdate(0)
  }

  protected override onUpdate(dt: number): void {
    super.onUpdate(dt)
    super.onFixedUpdate(0)
  }

  protected override createColliderDesc(): RAPIER.ColliderDesc {
    return RAPIER.ColliderDesc.cylinder(this.size.y / 2, this.size.x / 2)
      .setFriction(0.7)
      .setDensity(1.4)
  }

  protected override onDestroy(): void {
    this.geometry.dispose()
    this.material.dispose()
    super.onDestroy()
  }
}
