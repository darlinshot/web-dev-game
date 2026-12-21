import * as Three from "three"
import { Light } from "../core/Light.ts"
import { NormalId, normalIdDirection } from "../core/NormalId.ts"

export class SpotLight extends Light<Three.SpotLight> {
  private readonly target: Three.Object3D
  private readonly direction = new Three.Vector3()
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

  protected override onDestroy(): void {
    this.target.removeFromParent()
    super.onDestroy()
  }

  private applyFace(): void {
    normalIdDirection(this.faceValue, this.direction)
    this.target.position.copy(this.direction)
  }
}
