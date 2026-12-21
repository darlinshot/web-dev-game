import * as THREE from "three"
import { Light } from "../core/Light.ts"
import { World } from "../core/World.ts"

interface BaseLightOptions {
  color?: THREE.ColorRepresentation
  intensity?: number
}

export interface AmbientLightOptions extends BaseLightOptions { kind: "ambient" }
export interface DirectionalLightOptions extends BaseLightOptions {
  kind: "directional"
  castShadow?: boolean
  shadowMapSize?: number
  shadowCameraSize?: number
}
export interface PointLightOptions extends BaseLightOptions {
  kind: "point"
  distance?: number
  decay?: number
  castShadow?: boolean
  shadowMapSize?: number
}
export interface SpotLightOptions extends BaseLightOptions {
  kind: "spot"
  distance?: number
  angle?: number
  penumbra?: number
  decay?: number
  castShadow?: boolean
  shadowMapSize?: number
}

export type LightNodeOptions =
  | AmbientLightOptions
  | DirectionalLightOptions
  | PointLightOptions
  | SpotLightOptions

/** A Node3D wrapping a Three.js light, with the source Light API on top. */
export class LightNode extends Light<THREE.Light> {
  readonly light: THREE.Light
  readonly kind: LightNodeOptions["kind"]
  private readonly ownsTarget: boolean

  constructor(name: string, options: LightNodeOptions) {
    super(name, LightNode.createLight(options))
    this.light = this.object
    this.kind = options.kind
    this.ownsTarget =
      this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight

    if (this.light instanceof THREE.DirectionalLight) {
      this.light.target.name = `${name}Target`
      if (options.kind === "directional" && options.castShadow) {
        const mapSize = options.shadowMapSize ?? 2048
        this.light.shadow.mapSize.set(mapSize, mapSize)
        this.light.shadow.bias = -0.0001
        const size = options.shadowCameraSize ?? 15
        const camera = this.light.shadow.camera
        camera.left = -size
        camera.right = size
        camera.top = size
        camera.bottom = -size
        camera.near = 0.5
        camera.far = 100
        camera.updateProjectionMatrix()
      }
    } else if (this.light instanceof THREE.SpotLight) {
      this.light.target.name = `${name}Target`
      if (options.kind === "spot" && options.castShadow) {
        const mapSize = options.shadowMapSize ?? 2048
        this.light.shadow.mapSize.set(mapSize, mapSize)
        this.light.shadow.bias = -0.0001
      }
    } else if (this.light instanceof THREE.PointLight && options.kind === "point" && options.castShadow) {
      const mapSize = options.shadowMapSize ?? 1024
      this.light.shadow.mapSize.set(mapSize, mapSize)
      this.light.shadow.bias = -0.0001
    }
  }

  protected override onParentChanged(): void {
    super.onParentChanged()
    if (
      (this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight) &&
      this.parent
    ) {
      const world = this.firstValidParent(World)
      if (world instanceof World) {
        world.scene.add(this.light.target)
        this.light.target.updateMatrixWorld()
      }
    }
  }

  protected override onDestroy(): void {
    const shadow = (this.light as THREE.Light & { shadow?: THREE.LightShadow }).shadow
    shadow?.map?.dispose()
    shadow?.mapPass?.dispose()
    if (this.ownsTarget && (this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight)) {
      this.light.target.removeFromParent()
    }
    super.onDestroy()
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  private static createLight(options: LightNodeOptions): THREE.Light {
    switch (options.kind) {
      case "ambient":
        return new THREE.AmbientLight(options.color ?? 0xffffff, options.intensity ?? 1)
      case "directional": {
        const light = new THREE.DirectionalLight(options.color ?? 0xffffff, options.intensity ?? 1)
        light.castShadow = options.castShadow ?? false
        return light
      }
      case "point": {
        const light = new THREE.PointLight(
          options.color ?? 0xffffff,
          options.intensity ?? 1,
          options.distance ?? 0,
          options.decay ?? 2,
        )
        light.castShadow = options.castShadow ?? false
        return light
      }
      case "spot": {
        const light = new THREE.SpotLight(
          options.color ?? 0xffffff,
          options.intensity ?? 1,
          options.distance ?? 0,
          options.angle ?? Math.PI / 3,
          options.penumbra ?? 0,
          options.decay ?? 2,
        )
        light.castShadow = options.castShadow ?? false
        return light
      }
    }
  }
}
