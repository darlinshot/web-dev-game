import * as Three from "three"
import { Light } from "../core/Light.ts"
import { NormalId, normalIdDirection } from "../core/NormalId.ts"

export class DirectionalLight extends Light<Three.DirectionalLight> {
  private readonly target: Three.Object3D
  private readonly direction = new Three.Vector3()
  private faceValue: NormalId = NormalId.Front

  constructor(name: string) {
    super(name, new Three.DirectionalLight())
    this.target = this.object.target
    this.target.name = `${name}Target`
    this.object.add(this.target)
    this.applyFace()
  }

  get face(): NormalId { return this.faceValue }
  set face(value: NormalId) { this.faceValue = value; this.applyFace() }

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
  }
}
