import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import { PhysicsPart } from "./PhysicsPart"

/** A faceted barrel: size is [diameter, height, diameter]. */
export class CylinderPart extends PhysicsPart {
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
    this.setSize(size)
    this.configure(anchored)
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
