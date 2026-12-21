import * as THREE from "three"
import type { Connection } from "../core/Signal.ts"
import { World } from "../core/World.ts"
import { PerspectiveCamera } from "./PerspectiveCamera.ts"

const MAX_PITCH = 1.55

function clampPitch(value: number): number {
  return Math.min(MAX_PITCH, Math.max(-MAX_PITCH, value))
}

export interface CameraNodeOptions {
  fov?: number
  near?: number
  far?: number
  initialYaw?: number
  initialPitch?: number
}

/** First-person perspective camera driven by the World's pointer-locked mouse input. */
export class CameraNode extends PerspectiveCamera {
  private resizeConnection: Connection<[number, number]> | null = null
  private mouseConnection: Connection<[THREE.Vector2]> | null = null
  private world: World | null = null

  constructor(name: string = "Camera", options: CameraNodeOptions = {}) {
    super(name)
    this.fov = options.fov ?? 60
    this.near = options.near ?? 0.1
    this.far = options.far ?? 200
    this.yaw = options.initialYaw ?? 0
    this.pitch = options.initialPitch ?? 0
    this.applyRotation()
  }

  get heading(): number { return this.yaw }

  makeCurrent(): void {
    if (!this.world) return
    this.world.activeCamera = this as unknown as import("../core/Camera.ts").Camera<THREE.Camera>
  }

  protected override onParentChanged(): void {
    super.onParentChanged()
    const world = this.resolveWorld()
    if (world === this.world) return
    this.disconnect()
    this.world = world
    if (!world) return

    this.resizeConnection = world.resized.connect(this.onResized)
    if (world.input) this.mouseConnection = world.input.mouseMove.connect(this.onMouseMove)
    if (!world.activeCamera) this.makeCurrent()
    const size = world.renderer.getSize(new THREE.Vector2())
    if (size.y > 0) this.onResized(size.x, size.y)
    this.applyRotation()
  }

  protected override onDestroy(): void {
    this.disconnect()
    if (this.world?.activeCamera === (this as unknown as import("../core/Camera.ts").Camera<THREE.Camera>)) {
      this.world.activeCamera = null
    }
    this.world = null
    super.onDestroy()
  }

  private readonly onResized = (width: number, height: number): void => {
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private readonly onMouseMove = (delta: THREE.Vector2): void => {
    const world = this.world
    if (!world || !world.input?.pointerLocked) return
    if (delta.x === 0 && delta.y === 0) return
    const sensitivityX = world.mouseSensitivityX * 0.002
    const sensitivityY = world.mouseSensitivityY * 0.002
    this.yaw -= delta.x * sensitivityX
    const pitchDelta = delta.y * sensitivityY
    this.pitch = clampPitch(this.pitch - (world.invertMouseY ? -pitchDelta : pitchDelta))
    this.applyRotation()
  }

  private applyRotation(): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0)
    this.camera.updateMatrixWorld(true)
  }

  private resolveWorld(): World | null {
    let current: import("../core/Node.ts").Node | null = this.parent
    while (current) {
      if (current instanceof World) return current
      current = current.parent
    }
    return null
  }

  private disconnect(): void {
    this.resizeConnection?.disconnect()
    this.mouseConnection?.disconnect()
    this.resizeConnection = null
    this.mouseConnection = null
  }
}
