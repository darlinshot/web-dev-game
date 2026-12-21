import * as Three from "three"
import { BasePart } from "../core/BasePart.ts"
import { Light } from "../core/Light.ts"
import { NormalId, normalIdDirection } from "../core/NormalId.ts"

export class SurfaceLight extends Light<Three.SpotLight> {
  private readonly target: Three.Object3D
  private readonly direction = new Three.Vector3()
  private readonly surfaceOffset = new Three.Vector3()
  private faceValue: NormalId = NormalId.Front

  constructor(name: string) {
    super(name, new Three.SpotLight())
    this.target = this.object.target
    this.target.name = `${name}Target`
    this.object.add(this.target)
    this.applyFace()
  }

  get angle(): number { return Three.MathUtils.radToDeg(this.object.angle) * 2 }
  set angle(value: number) {
    this.object.angle = Three.MathUtils.degToRad(Three.MathUtils.clamp(value, 0, 180) / 2)
  }

  get face(): NormalId { return this.faceValue }
  set face(value: NormalId) { this.faceValue = value; this.applyFace() }

  get range(): number { return this.object.distance }
  set range(value: number) { this.object.distance = value }

  protected override onParentChanged(): void {
    super.onParentChanged()
    this.applyFace()
  }

  protected override onDestroy(): void {
    this.target.removeFromParent()
    super.onDestroy()
  }

  private applyFace(): void {
    normalIdDirection(this.faceValue, this.direction)
    this.target.position.copy(this.direction)

    const parent = this.parent
    if (!(parent instanceof BasePart)) {
      this.object.position.set(0, 0, 0)
      return
    }

    const size = parent.size
    const scale = parent.scale
    this.surfaceOffset.set(
      this.direction.x * size.x / 2,
      this.direction.y * size.y / 2,
      this.direction.z * size.z / 2,
    )
    this.object.position.set(
      scale.x !== 0 ? this.surfaceOffset.x / scale.x : 0,
      scale.y !== 0 ? this.surfaceOffset.y / scale.y : 0,
      scale.z !== 0 ? this.surfaceOffset.z / scale.z : 0,
    )
  }
}
