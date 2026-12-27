import * as Three from "three"
import { Light } from "@/game/core/Light"
import { NormalId, normalIdDirection } from "@/game/core/NormalId"

/** Roblox-style spotlight. The public angle is a full cone angle in degrees. */
export class SpotLight extends Light<Three.SpotLight> {
  private readonly target: Three.Object3D
  private readonly direction = new Three.Vector3()
  private faceValue: NormalId = NormalId.Front

  constructor(name: string) {
    super(name, new Three.SpotLight())

    this.target = this.object.target
    this.target.name = `${name}Target`
    // Parenting the target to the light keeps its world transform inside the
    // engine's node hierarchy while still following the parent part's rotation.
    this.object.add(this.target)
    this.applyFace()
    this.object.shadow.bias = -0.0001
    this.object.shadow.normalBias = 0.5
  }

  get angle(): number {
    return Three.MathUtils.radToDeg(this.object.angle) * 2
  }

  set angle(value: number) {
    this.object.angle = Three.MathUtils.degToRad(Three.MathUtils.clamp(value, 0, 180) / 2)
  }

  get face(): NormalId {
    return this.faceValue
  }

  set face(value: NormalId) {
    this.faceValue = value
    this.applyFace()
  }

  get range(): number {
    return this.object.distance
  }

  set range(value: number) {
    this.object.distance = value
  }

  protected override onDestroy(): void {
    this.target.removeFromParent()
    super.onDestroy()
  }

  private applyFace(): void {
    normalIdDirection(this.faceValue, this.direction)
    this.target.position.copy(this.direction)
  }
}
