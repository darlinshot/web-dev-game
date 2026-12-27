import * as Three from "three"
import { Light } from "@/game/core/Light"
import { NormalId, normalIdDirection } from "@/game/core/NormalId"

/**
 * Roblox-style directional light. The light shines in a constant direction
 * determined by its `face` property relative to its parent (or world if no
 * parent). Uses a Three.js DirectionalLight with a target object.
 */
export class DirectionalLight extends Light<Three.DirectionalLight> {
  private readonly target: Three.Object3D
  private readonly direction = new Three.Vector3(0, -1, 0)
  private faceValue: NormalId = NormalId.Front

  constructor(name: string) {
    super(name, new Three.DirectionalLight())

    this.target = this.object.target
    this.target.name = `${name}Target`
    this.object.add(this.target)
    this.applyFace()
    this.object.shadow.bias = -0.0001
    this.object.shadow.normalBias = 0.02 
  }

  get face(): NormalId {
    return this.faceValue
  }

  set face(value: NormalId) {
    this.faceValue = value
    this.applyFace()
  }

  protected override onParentChanged(): void {
    super.onParentChanged()
    this.applyFace()
  }

  protected override onDestroy(): void {
    this.target.removeFromParent()
    super.onDestroy()
  }

  private applyFace(): void {
    this.target.position.copy(this.direction)
  }
}
