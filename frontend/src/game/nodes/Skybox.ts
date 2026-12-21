import * as THREE from "three"
import { Node } from "../core/Node.ts"
import { World } from "../core/World.ts"

export interface SkyboxColorOptions {
  kind: "color"
  color: THREE.ColorRepresentation
}

export interface SkyboxGradientOptions {
  kind: "gradient"
  top: THREE.ColorRepresentation
  bottom: THREE.ColorRepresentation
  size?: number
}

export interface SkyboxCubeOptions {
  kind: "cubemap"
  texture: THREE.CubeTexture
}

export type SkyboxOptions = SkyboxColorOptions | SkyboxGradientOptions | SkyboxCubeOptions

/** Scene-level background controller. */
export class Skybox extends Node {
  private readonly options: SkyboxOptions
  private ownedTexture: THREE.Texture | null = null
  private previousBackground: THREE.Color | THREE.Texture | null = null
  private world: World | null = null

  constructor(name: string = "Skybox", options: SkyboxOptions) {
    super(name)
    this.options = options
  }

  protected override onParentChanged(_oldParent: Node | null, newParent: Node | null): void {
    void newParent
    const world = this.findWorld()
    if (world === this.world) return
    if (this.world) this.world.scene.background = this.previousBackground
    this.world = world
    if (!world) return

    this.previousBackground = world.scene.background
    if (this.options.kind === "color") {
      world.scene.background = new THREE.Color(this.options.color)
      return
    }
    if (this.options.kind === "gradient") {
      this.ownedTexture = this.createGradientTexture(
        this.options.top,
        this.options.bottom,
        this.options.size ?? 256,
      )
      world.scene.background = this.ownedTexture
      return
    }
    world.scene.background = this.options.texture
  }

  protected override onDestroy(): void {
    if (this.world) this.world.scene.background = this.previousBackground
    this.disposeOwnedTexture()
    this.previousBackground = null
    this.world = null
    super.onDestroy()
  }

  private findWorld(): World | null {
    let current = this.parent
    while (current) {
      if (current instanceof World) return current
      current = current.parent
    }
    return null
  }

  private createGradientTexture(
    top: THREE.ColorRepresentation,
    bottom: THREE.ColorRepresentation,
    size: number,
  ): THREE.CanvasTexture {
    const canvas = document.createElement("canvas")
    canvas.width = 1
    canvas.height = size
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      const fallback = new THREE.DataTexture(
        new Uint8Array([
          ...new THREE.Color(top).multiplyScalar(255).toArray().map((v) => Math.round(v)),
          255,
        ]),
        1,
        1,
      )
      fallback.needsUpdate = true
      return fallback as unknown as THREE.CanvasTexture
    }
    const gradient = ctx.createLinearGradient(0, 0, 0, size)
    gradient.addColorStop(0, new THREE.Color(top).getStyle())
    gradient.addColorStop(1, new THREE.Color(bottom).getStyle())
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 1, size)
    const texture = new THREE.CanvasTexture(canvas)
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
  }

  private disposeOwnedTexture(): void {
    this.ownedTexture?.dispose()
    this.ownedTexture = null
  }
}
