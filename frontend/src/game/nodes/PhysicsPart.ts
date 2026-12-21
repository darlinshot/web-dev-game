import { BasePart } from "../core/BasePart.ts"

/** Bridges BasePart physics hooks into the single World loop. */
export abstract class PhysicsPart extends BasePart {
  protected override onUpdate(_dt: number): void {
    this.updatePhysics()
  }

  public updatePhysics(): void {
    this.syncBodyToTransform()
    super.onFixedUpdate(0)
    this.syncTransformToBody()
  }

  protected configure(anchored: boolean): void {
    this.anchored = !anchored
    this.anchored = anchored
  }

  protected setSize(size: [number, number, number]): void {
    this.size.set(size[0], size[1], size[2])
    this.scale.copy(this.size)
  }
}
