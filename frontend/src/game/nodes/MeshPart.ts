import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { BasePart } from "@/game/core/BasePart"

export type MeshCollisionMode = "convex" | "trimesh"

export interface MeshPartOptions {
  size?: [number, number, number]
  anchored?: boolean
  collision?: MeshCollisionMode
  density?: number
  friction?: number
}
/**
 * A BasePart whose visible object is a glTF/glb scene. Its Rapier collider is
 * generated from the loaded geometry, not from a placeholder primitive.
 */
export class MeshPart extends BasePart {
  readonly ready: Promise<void>

  private readonly collisionMode: MeshCollisionMode
  private readonly density: number
  private readonly friction: number
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly textures = new Set<Three.Texture>()

  private vertices = new Float32Array()
  private indices = new Uint32Array()
  private loaded = false
  private disposed = false

  constructor(name: string, url: string) {
    super(name, new Three.Group())

    const size = [1, 1, 1]
    this.size.set(size[0], size[1], size[2])
    this.scale.copy(this.size)

    const anchored = true
    this.anchored = !anchored
    this.anchored = anchored

    this.collisionMode = "trimesh" //options.collision ?? (anchored ? "trimesh" : "convex")
    this.density = 1
    this.friction = 0.8
    this.object.castShadow = true
    this.object.receiveShadow = true
    this.ready = this.load(url)
  }

  get isLoaded(): boolean {
    return this.loaded
  }

  protected override onParentChanged(): void {
    super.onParentChanged()
    if (!this.loaded) return

    super.onFixedUpdate(0)
    this.syncTransformToBody()
  }

  protected override onUpdate(dt: number): void {
    super.onUpdate(dt)
    if (!this.loaded) return

    super.onFixedUpdate(0)
    this.syncBodyToTransform()
    this.syncTransformToBody()
  }

  protected override createColliderDesc(): RAPIER.ColliderDesc {
    const mode = this.collisionMode
    let desc: RAPIER.ColliderDesc | null = null

    if (mode === "trimesh" && this.vertices.length > 0 && this.indices.length > 0) {
      desc = RAPIER.ColliderDesc.trimesh(this.vertices, this.indices)
    } else if (this.vertices.length > 0) {
      desc = RAPIER.ColliderDesc.convexHull(this.vertices)
    }

    desc ??= this.createBoundsDesc()
    return (desc ?? RAPIER.ColliderDesc.cuboid(0.25, 0.25, 0.25))
      .setDensity(this.density)
      .setFriction(this.friction)
  }

  protected override onDestroy(): void {
    this.disposed = true
    this.disposeResources()
    super.onDestroy()
  }

  // Override BasePart.setShadows to traverse the glTF scene and enable/disable
  // shadows on every mesh component, rather than just the group-level property.
  public override setShadows(value: boolean): void {
    this.object.traverse((object) => {
      if (object instanceof Three.Mesh) {
        object.castShadow = value
        object.receiveShadow = value
      }
    })
    // Also set the group level for any direct access
    this.object.castShadow = value
    this.object.receiveShadow = value
  }

  private async load(url: string): Promise<void> {
    try {
      const gltf = await new GLTFLoader().loadAsync(url)

      if (this.disposed) {
        this.collectResources(gltf.scene)
        this.disposeResources()
        return
      }

      this.object.add(gltf.scene)

      // Enable shadows on every mesh in the loaded glTF so the lamp/moon
      // (which have castShadow=true) actually cast, and the floor/walls
      // can receive them.
      this.object.traverse((object) => {
        if (object instanceof Three.Mesh) {
          object.castShadow = true
          object.receiveShadow = true
        }
      })

      this.collectResources(this.object)
      this.object.updateMatrixWorld(true)
      this.buildCollisionData()

      this.loaded = true
      super.onFixedUpdate(0)
      this.syncTransformToBody()
    } catch (error) {
      console.error(`NIGHT SHIFT: MeshPart "${this.name}" failed to load "${url}".`, error)
    }
  }

  private buildCollisionData(): void {
    const points: number[] = []
    const triangles: number[] = []
    const vertex = new Three.Vector3()
    const relative = new Three.Matrix4()
    const inverse = new Three.Matrix4().copy(this.object.matrixWorld).invert()

    this.object.traverse((object) => {
      if (!(object instanceof Three.Mesh)) return

      const position = object.geometry.getAttribute("position")
      if (!position) return

      relative.copy(inverse).multiply(object.matrixWorld)
      const base = points.length / 3

      for (let index = 0; index < position.count; index += 1) {
        vertex.fromBufferAttribute(position, index)
          .applyMatrix4(relative)
          .multiply(this.scale)
        points.push(vertex.x, vertex.y, vertex.z)
      }

      const index = object.geometry.getIndex()
      if (index) {
        for (let i = 0; i < index.count; i += 1) triangles.push(base + index.getX(i))
      } else {
        for (let i = 0; i < position.count; i += 1) triangles.push(base + i)
      }
    })

    this.vertices = new Float32Array(points)
    this.indices = new Uint32Array(triangles)
  }

  private createBoundsDesc(): RAPIER.ColliderDesc | null {
    if (this.vertices.length === 0) return null

    let minX = Infinity
    let minY = Infinity
    let minZ = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    let maxZ = -Infinity

    for (let i = 0; i < this.vertices.length; i += 3) {
      const x = this.vertices[i]
      const y = this.vertices[i + 1]
      const z = this.vertices[i + 2]
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      minZ = Math.min(minZ, z)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
      maxZ = Math.max(maxZ, z)
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(minZ)) return null

    return RAPIER.ColliderDesc.cuboid(
      Math.max((maxX - minX) / 2, 0.01),
      Math.max((maxY - minY) / 2, 0.01),
      Math.max((maxZ - minZ) / 2, 0.01),
    ).setTranslation(
      (minX + maxX) / 2,
      (minY + maxY) / 2,
      (minZ + maxZ) / 2,
    )
  }

  private collectResources(root: Three.Object3D): void {
    root.traverse((object) => {
      if (!(object instanceof Three.Mesh)) return

      this.geometries.add(object.geometry)
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        this.materials.add(material)
        for (const value of Object.values(material)) {
          if (value instanceof Three.Texture) this.textures.add(value)
        }
      }
    })
  }

  private disposeResources(): void {
    this.geometries.forEach((geometry) => geometry.dispose())
    this.materials.forEach((material) => material.dispose())
    this.textures.forEach((texture) => texture.dispose())
    this.geometries.clear()
    this.materials.clear()
    this.textures.clear()
  }
}
