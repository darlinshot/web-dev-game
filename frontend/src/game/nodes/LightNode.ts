import * as THREE from "three";
import { Node3D } from "../core/Node3D";

interface BaseLightOptions {
  color?: THREE.ColorRepresentation;
  intensity?: number;
}

export interface AmbientLightOptions extends BaseLightOptions {
  kind: "ambient";
}

export interface DirectionalLightOptions extends BaseLightOptions {
  kind: "directional";
  castShadow?: boolean;
  shadowMapSize?: number;
  /** Half-size of the directional shadow camera frustum. */
  shadowCameraSize?: number;
}

export interface PointLightOptions extends BaseLightOptions {
  kind: "point";
  distance?: number;
  decay?: number;
  castShadow?: boolean;
  shadowMapSize?: number;
}

export interface SpotLightOptions extends BaseLightOptions {
  kind: "spot";
  distance?: number;
  angle?: number;
  penumbra?: number;
  decay?: number;
  castShadow?: boolean;
  shadowMapSize?: number;
}

export type LightNodeOptions =
  | AmbientLightOptions
  | DirectionalLightOptions
  | PointLightOptions
  | SpotLightOptions;

/**
 * A Node3D wrapping a Three.js light.
 *
 * Uses a discriminated union so the constructor stays type-safe without
 * a class-per-light explosion. Directional/spot targets are parented into
 * the scene on enter so moving the light updates its direction correctly.
 */
export class LightNode extends Node3D {
  readonly light: THREE.Light;
  readonly kind: LightNodeOptions["kind"];
  private readonly ownsTarget: boolean;

  constructor(name: string, options: LightNodeOptions) {
    const light = LightNode._createLight(options);
    super(name, light);
    this.light = light;
    this.kind = options.kind;
    this.ownsTarget =
      this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight;

    if (this.light instanceof THREE.DirectionalLight) {
      this.light.target.name = `${name}Target`;
      if (options.kind === "directional" && options.castShadow) {
        const mapSize = options.shadowMapSize ?? 2048;
        this.light.shadow.mapSize.set(mapSize, mapSize);
        this.light.shadow.bias = -0.0001;
        const d = options.shadowCameraSize ?? 15;
        const cam = this.light.shadow.camera;
        cam.left = -d;
        cam.right = d;
        cam.top = d;
        cam.bottom = -d;
        cam.near = 0.5;
        cam.far = 100;
        cam.updateProjectionMatrix();
      }
    } else if (this.light instanceof THREE.SpotLight) {
      this.light.target.name = `${name}Target`;
      if (options.kind === "spot" && options.castShadow) {
        const mapSize = options.shadowMapSize ?? 2048;
        this.light.shadow.mapSize.set(mapSize, mapSize);
        this.light.shadow.bias = -0.0001;
      }
    } else if (this.light instanceof THREE.PointLight) {
      if (options.kind === "point" && options.castShadow) {
        const mapSize = options.shadowMapSize ?? 1024;
        this.light.shadow.mapSize.set(mapSize, mapSize);
        this.light.shadow.bias = -0.0001;
      }
    }
  }

  /**
   * Directional/spot lights need their target in the scene graph for
   * transforms to be evaluated correctly. We attach it on enter and detach on exit.
   */
  protected override onEnter(): void {
    super.onEnter();
    if (
      (this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight) &&
      this.tree
    ) {
      // Attach target to scene root so it has a stable world transform.
      // The target's local position defaults to (0,0,0), which is fine for
      // a light pointing at the origin; users can move it via light.target.position.
      this.tree.scene.add(this.light.target);
      this.light.target.updateMatrixWorld();
    }
  }

  protected override onExit(): void {
    if (this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight) {
      this.light.target.removeFromParent();
    }
    super.onExit();
  }

  /** Dispose shadow map GPU resources if present. */
  protected override onDispose(): void {
    const shadow = (this.light as THREE.Light & { shadow?: THREE.LightShadow }).shadow;
    if (shadow?.map) {
      shadow.map.dispose();
    }
    if (shadow?.mapPass) {
      shadow.mapPass.dispose();
    }
    if (this.ownsTarget && (this.light instanceof THREE.DirectionalLight || this.light instanceof THREE.SpotLight)) {
      this.light.target.removeFromParent();
    }
  }

  /** Enable or disable the light (visibility + intensity). */
  setEnabled(enabled: boolean): void {
    this.light.visible = enabled;
    // For lights without intensity (ambient), visible is sufficient.
    // For others, we could also set intensity to 0, but visible covers it.
  }

  private static _createLight(options: LightNodeOptions): THREE.Light {
    switch (options.kind) {
      case "ambient":
        return new THREE.AmbientLight(options.color ?? 0xffffff, options.intensity ?? 1);
      case "directional": {
        const light = new THREE.DirectionalLight(
          options.color ?? 0xffffff,
          options.intensity ?? 1,
        );
        light.castShadow = options.castShadow ?? false;
        return light;
      }
      case "point": {
        const light = new THREE.PointLight(
          options.color ?? 0xffffff,
          options.intensity ?? 1,
          options.distance ?? 0,
          options.decay ?? 2,
        );
        light.castShadow = options.castShadow ?? false;
        return light;
      }
      case "spot": {
        const light = new THREE.SpotLight(
          options.color ?? 0xffffff,
          options.intensity ?? 1,
          options.distance ?? 0,
          options.angle ?? Math.PI / 3,
          options.penumbra ?? 0,
          options.decay ?? 2,
        );
        light.castShadow = options.castShadow ?? false;
        return light;
      }
    }
  }
}
