import * as THREE from "three";
import { Node3D } from "../core/Node3D.ts";

export interface MeshNodeOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  /**
   * When true, this node disposes its geometry/material on destroy even if
   * they were provided by the caller. Defaults to false for caller-owned
   * resources and true for the static primitive helpers.
   */
  ownsResources?: boolean;
}

/**
 * A Node3D wrapping a THREE.Mesh.
 *
 * Resource ownership is explicit to avoid double-disposing shared assets:
 * primitives created by the static helpers are owned by the node, while
 * caller-provided geometry/materials are left alone unless ownsResources is set.
 */
export class MeshNode extends Node3D<THREE.Mesh> {
  readonly mesh: THREE.Mesh;
  private readonly ownsResources: boolean;

  constructor(
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    options: MeshNodeOptions = {},
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    super(name, mesh);
    this.mesh = mesh;
    this.mesh.castShadow = options.castShadow ?? false;
    this.mesh.receiveShadow = options.receiveShadow ?? false;
    this.ownsResources = options.ownsResources ?? false;
  }

  /** Create a box mesh. The node owns the generated geometry/material. */
  static box(
    size: number | [number, number, number],
    color: THREE.ColorRepresentation,
    options: Omit<MeshNodeOptions, "ownsResources"> = {},
  ): MeshNode {
    const [w, h, d] = typeof size === "number" ? [size, size, size] : size;
    const geometry = new THREE.BoxGeometry(w, h, d);
    const material = new THREE.MeshStandardMaterial({ color });
    return new MeshNode("Box", geometry, material, { ...options, ownsResources: true });
  }

  /** Create a plane mesh. The node owns the generated geometry/material. */
  static plane(
    width: number,
    height: number,
    color: THREE.ColorRepresentation,
    options: Omit<MeshNodeOptions, "ownsResources"> = {},
  ): MeshNode {
    const geometry = new THREE.PlaneGeometry(width, height);
    const material = new THREE.MeshStandardMaterial({ color });
    return new MeshNode("Plane", geometry, material, { ...options, ownsResources: true });
  }

  /** Create a sphere mesh. The node owns the generated geometry/material. */
  static sphere(
    radius: number,
    color: THREE.ColorRepresentation,
    options: Omit<MeshNodeOptions, "ownsResources"> = {},
  ): MeshNode {
    const geometry = new THREE.SphereGeometry(radius, 32, 16);
    const material = new THREE.MeshStandardMaterial({ color });
    return new MeshNode("Sphere", geometry, material, { ...options, ownsResources: true });
  }

  /**
   * Dispose owned GPU resources. Shared/caller-provided resources are not touched
   * unless ownsResources was explicitly set.
   */
  protected override onDestroy(): void {
    if (!this.ownsResources) {
      super.onDestroy();
      return;
    }
    this.mesh.geometry.dispose();
    if (Array.isArray(this.mesh.material)) {
      for (const mat of this.mesh.material) {
        mat.dispose();
      }
    } else {
      this.mesh.material.dispose();
    }
    super.onDestroy();
  }

  /**
   * Create a capsule (cylinder with hemispherical ends) mesh.
   * The node owns the generated geometry/material.
   */
  static capsule(
    radius: number,
    height: number,
    capSegments: number = 4,
    radialSegments: number = 12,
    color: THREE.ColorRepresentation = 0xffffff,
    options: Omit<MeshNodeOptions, "ownsResources"> = {},
  ): MeshNode {
    // Capsule = cylinder (height - 2*radius) + two hemispheres
    // Three.js doesn't have a built-in CapsuleGeometry in older versions, so we compose it.
    const cylinderHeight = Math.max(0, height - radius * 2);
    const geometry = new THREE.CapsuleGeometry(radius, cylinderHeight, capSegments, radialSegments);
    const material = new THREE.MeshStandardMaterial({ color });
    return new MeshNode("Capsule", geometry, material, { ...options, ownsResources: true });
  }

  // TODO: asset loader - add MeshNode.fromGLTF(...) / an AssetLoader node when glTF loading is needed.
}
