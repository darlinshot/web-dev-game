import { BasePart } from "@/game/core/BasePart"

/**
 * Bridges BasePart's physics hooks into the current World loop.
 *
 * World steps Rapier during fixedUpdate and then runs node update hooks, so
 * update must pull the step that just happened and push the transform used by
 * the next one.
 */
export abstract class PhysicsPart extends BasePart {
  protected override onUpdate(_dt: number): void {
    this.updatePhysics()
  }

  public updatePhysics(): void {
    this.syncBodyToTransform()
    super.onFixedUpdate(0) // BasePart registers itself lazily here.
    this.syncTransformToBody()
  }

  protected configure(anchored: boolean): void {
    // Toggling twice marks the part for a body rebuild on the first sync.
    this.anchored = !anchored
    this.anchored = anchored
  }

  protected setSize(size: [number, number, number]): void {
    this.size.set(size[0], size[1], size[2])
    this.scale.copy(this.size)
  }
}
