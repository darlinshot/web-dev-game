import * as THREE from "three";
import { clone as cloneSceneGraph } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Node3D } from "../core/Node3D";
import type { GLTFLoadResult } from "../assets/AssetLoader";
import type { SceneTree } from "../core/SceneTree";
import { ResourceTrackerHelpers } from "../core/ResourceTracker";

/** Material properties that may hold a Texture (used for tracking/disposal). */
const TEXTURE_MAP_KEYS = [
  "map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap",
  "alphaMap", "aoMap", "lightMap", "envMap", "specularMap",
  "clearcoatMap", "clearcoatRoughnessMap", "clearcoatNormalMap",
  "sheenMap", "sheenRoughnessMap", "iridescenceMap",
  "iridescenceThicknessMap", "transmissionMap", "thicknessMap",
] as const;

/** Collect the distinct textures referenced by a material's texture-map slots. */
function materialTextures(material: THREE.Material): THREE.Texture[] {
  const record = material as unknown as Record<string, unknown>;
  const textures: THREE.Texture[] = [];
  for (const key of TEXTURE_MAP_KEYS) {
    const value = record[key];
    if (value instanceof THREE.Texture && !textures.includes(value)) {
      textures.push(value);
    }
  }
  return textures;
}

/**
 * Clone a loaded scene for reuse by an additional ModelNode.
 *
 * A Three.js Object3D can only have one parent, so handing the same loaded
 * scene to two ModelNodes would silently steal it from the first node.
 * The clone gets its own hierarchy (SkeletonUtils, so skinned meshes keep
 * working) and its own geometry/material/texture clones (deduplicated, so
 * sharing *within* the model is preserved). Disposing one instance then
 * cannot dispose GPU resources still used by the other.
 */
function cloneSceneForReuse(scene: THREE.Group): THREE.Group {
  const cloned = cloneSceneGraph(scene) as unknown as THREE.Group;
  const geometryClones = new Map<string, THREE.BufferGeometry>();
  const materialClones = new Map<string, THREE.Material>();
  const textureClones = new Map<string, THREE.Texture>();

  const cloneTexture = (texture: THREE.Texture): THREE.Texture => {
    let clonedTexture = textureClones.get(texture.uuid);
    if (!clonedTexture) {
      clonedTexture = texture.clone();
      clonedTexture.needsUpdate = true;
      textureClones.set(texture.uuid, clonedTexture);
    }
    return clonedTexture;
  };

  const cloneMaterial = (material: THREE.Material): THREE.Material => {
    let clonedMaterial = materialClones.get(material.uuid);
    if (!clonedMaterial) {
      clonedMaterial = material.clone();
      const source = material as unknown as Record<string, unknown>;
      const target = clonedMaterial as unknown as Record<string, unknown>;
      for (const key of TEXTURE_MAP_KEYS) {
        const value = source[key];
        if (value instanceof THREE.Texture) {
          target[key] = cloneTexture(value);
        }
      }
      materialClones.set(material.uuid, clonedMaterial);
    }
    return clonedMaterial;
  };

  cloned.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      const geometry = object.geometry;
      if (geometry) {
        const existingGeometry = geometryClones.get(geometry.uuid);
        const clonedGeometry = existingGeometry ?? geometry.clone();
        if (!existingGeometry) geometryClones.set(geometry.uuid, clonedGeometry);
        object.geometry = clonedGeometry;
      }
      if (object.material) {
        object.material = Array.isArray(object.material)
          ? object.material.map(cloneMaterial)
          : cloneMaterial(object.material);
      }
    }
  });
  return cloned;
}

/**
 * Dispose every geometry/material/texture reachable from `root` exactly
 * once (shared resources within the model are deduplicated), untracking
 * them from `tracker` first when present.
 */
function disposeObjectResources(
  root: THREE.Object3D,
  tracker: SceneTree["resourceTracker"] | null,
): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of meshMaterials) {
          materials.add(material);
          for (const texture of materialTextures(material)) textures.add(texture);
        }
      }
    }
  });
  for (const geometry of geometries) {
    if (tracker) ResourceTrackerHelpers.untrackGeometry(tracker, geometry);
    geometry.dispose();
  }
  for (const texture of textures) {
    if (tracker) ResourceTrackerHelpers.untrackTexture(tracker, texture);
    texture.dispose();
  }
  for (const material of materials) {
    if (tracker) ResourceTrackerHelpers.untrackMaterial(tracker, material);
    material.dispose();
  }
}

export interface ModelNodeOptions {
  /** When true, this node disposes the model's geometry/materials on destroy. */
  ownsResources?: boolean;
  /** Cast shadows from the model. */
  castShadow?: boolean;
  /** Receive shadows on the model. */
  receiveShadow?: boolean;
  /** Initial visibility state. Default: true. */
  visible?: boolean;
  /** Whether to auto-create AnimationMixer for animated models. Default: true. */
  autoCreateMixer?: boolean;
}

/**
 * A Node3D that wraps a loaded GLTF/GLB model.
 *
 * The model is attached as a child of this node's Object3D, preserving the
 * parent Node3D's transform (position, rotation, scale). The model's local
 * transforms are relative to this node.
 *
 * Resource ownership is explicit: if ownsResources is true, the node will
 * dispose geometries, materials, and textures when destroyed.
 * Resources are tracked in SceneTree's ResourceTracker when available.
 *
 * Sharing one load result between ModelNodes: the first node claims the
 * loaded scene; later nodes receive an independent clone (see
 * cloneSceneForReuse), so the instances never steal each other's hierarchy
 * or dispose each other's GPU resources. Callers that need fully separate
 * loads should still prefer one AssetLoader.load() per instance.
 */
export class ModelNode extends Node3D {
  /** The root Group of the loaded model (child of this.object3d). */
  readonly modelRoot: THREE.Group;

  /** The parsed GLTF result (animations, cameras, etc.). */
  readonly gltf: GLTFLoadResult["gltf"];

  /** Animation mixer for playing GLTF animations. */
  readonly mixer: THREE.AnimationMixer | null;

  private readonly ownsResources: boolean;
  private readonly autoCreateMixer: boolean;
  private resourceTracker: SceneTree["resourceTracker"] | null = null;
  /** Tracker instance resources were last tracked with (null = not tracked yet). */
  private _trackedBy: SceneTree["resourceTracker"] | null = null;

  /**
   * Create a ModelNode from a pre-loaded GLTF result.
   *
   * @param name - Node name
   * @param loadResult - Result from AssetLoader.load()
   * @param options - Node options
   */
  constructor(name: string, loadResult: GLTFLoadResult, options: ModelNodeOptions & { resourceTracker?: SceneTree["resourceTracker"] } = {}) {
    // Create a Group to hold the model, then wrap it in Node3D. A scene that
    // already has a parent is claimed by another ModelNode/container, so
    // clone it instead of stealing it (see cloneSceneForReuse).
    const modelRoot =
      loadResult.scene.parent === null ? loadResult.scene : cloneSceneForReuse(loadResult.scene);
    const container = new THREE.Group();
    container.add(modelRoot);
    container.name = name;

    super(name, container);

    this.modelRoot = modelRoot;
    this.gltf = loadResult.gltf;
    this.ownsResources = options.ownsResources ?? true;
    this.autoCreateMixer = options.autoCreateMixer ?? true;
    this.resourceTracker = options.resourceTracker ?? null;

    // Create AnimationMixer if the model has animations and auto-create is enabled
    if (this.autoCreateMixer && loadResult.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(this.modelRoot);
    } else {
      this.mixer = null;
    }

    // Apply shadow settings
    this.modelRoot.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = options.castShadow ?? true;
        object.receiveShadow = options.receiveShadow ?? true;
      }
    });

    // Track resources in ResourceTracker if available
    this._trackResources();

    // Set initial visibility
    this.object3d.visible = options.visible ?? true;
  }

  /**
   * When entering a tracked tree, adopt the tree's ResourceTracker if the
   * caller did not supply one (SceneTree is the owner). Parent attachment
   * (Node3D.onEnter) must run first so the model enters the scene graph.
   */
  protected override onEnter(): void {
    super.onEnter();
    const treeTracker = this.tree?.resourceTracker ?? null;
    if (treeTracker && treeTracker !== this.resourceTracker) {
      this.resourceTracker = treeTracker;
    }
    if (this.resourceTracker && this.resourceTracker !== this._trackedBy) {
      this._trackResources();
    }
  }

  /** Track model resources in the resource tracker. */
  private _trackResources(): void {
    const tracker = this.resourceTracker;
    if (!tracker || !tracker.enabled) return;

    this.modelRoot.traverse((object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh) {
        if (object.geometry) {
          ResourceTrackerHelpers.trackGeometry(tracker, object.geometry, object.name || "GLTFGeometry");
        }
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            ResourceTrackerHelpers.trackMaterial(tracker, material, object.name || "GLTFMaterial");
            // Track all texture maps from material
            this._trackMaterialTextures(material, object.name || "GLTF");
          }
        }
      }
    });
    this._trackedBy = tracker;
  }

  /** Track all texture maps from a material. */
  private _trackMaterialTextures(material: THREE.Material, prefix: string): void {
    const tracker = this.resourceTracker;
    if (!tracker || !tracker.enabled) return;

    const record = material as unknown as Record<string, unknown>;
    for (const key of TEXTURE_MAP_KEYS) {
      const value = record[key];
      if (value instanceof THREE.Texture) {
        ResourceTrackerHelpers.trackTexture(tracker, value, `${prefix}_${key}`);
      }
    }
  }

  /**
   * Create a ModelNode from a URL (loads asynchronously).
   *
   * No node exists until the load succeeds: if loading fails, is cancelled,
   * or the loader is disposed, the returned promise rejects and no partial
   * node (or GPU resources from a late-arriving load) is left behind.
   *
   * @param name - Node name
   * @param url - URL to the .gltf or .glb file
   * @param assetLoader - AssetLoader (or structural equivalent) to load with;
   *   its ResourceTracker is inherited unless `options.resourceTracker` is set
   * @param options - Node options
   * @returns Promise resolving to the created ModelNode
   */
  static async fromURL(
    name: string,
    url: string,
    assetLoader: {
      load(url: string): Promise<GLTFLoadResult>;
      resourceTracker?: SceneTree["resourceTracker"] | null;
    },
    options: ModelNodeOptions & { resourceTracker?: SceneTree["resourceTracker"] } = {},
  ): Promise<ModelNode> {
    const loadResult = await assetLoader.load(url);
    const sceneWasFresh = loadResult.scene.parent === null;
    try {
      return new ModelNode(name, loadResult, {
        ...options,
        resourceTracker: options.resourceTracker ?? assetLoader.resourceTracker ?? null,
      });
    } catch (error) {
      // Construction claimed a freshly loaded scene and then failed: dispose
      // it so nothing leaks. A reused (already-parented) scene belongs to
      // another ModelNode and must be left intact.
      if (sceneWasFresh) {
        disposeObjectResources(loadResult.scene, assetLoader.resourceTracker ?? null);
      }
      throw error;
    }
  }

  /**
   * Get the model's bounding box in world space (computed from child meshes).
   * World matrices are refreshed first so the result reflects the node's
   * current transform even if no frame has rendered since it moved.
   */
  getBoundingBox(out: THREE.Box3 = new THREE.Box3()): THREE.Box3 {
    out.makeEmpty();
    this.object3d.updateWorldMatrix(true, true);
    this.modelRoot.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        if (!object.geometry.boundingBox) {
          object.geometry.computeBoundingBox();
        }
        if (object.geometry.boundingBox) {
          const meshBox = object.geometry.boundingBox.clone();
          meshBox.applyMatrix4(object.matrixWorld);
          out.union(meshBox);
        }
      }
    });
    return out;
  }

  /** Get the model's bounding sphere (enclosing sphere of the world AABB). */
  getBoundingSphere(out: THREE.Sphere = new THREE.Sphere()): THREE.Sphere {
    const box = this.getBoundingBox();
    if (box.isEmpty()) {
      out.center.set(0, 0, 0);
      out.radius = 0;
      return out;
    }
    box.getCenter(out.center);
    out.radius = box.getSize(new THREE.Vector3()).length() / 2;
    return out;
  }

  /** Set visibility of the entire model. */
  setVisible(visible: boolean): void {
    this.object3d.visible = visible;
  }

  /** Get current visibility. */
  get visible(): boolean {
    return this.object3d.visible;
  }

  /** Play an animation by name (requires AnimationMixer setup externally). */
  getAnimations(): THREE.AnimationClip[] {
    return this.gltf.animations;
  }

  /**
   * Get the AnimationMixer for this model. Returns null if the model has
   * no animations or if autoCreateMixer was disabled.
   */
  getAnimationMixer(): THREE.AnimationMixer | null {
    return this.mixer;
  }

  /**
   * Play an animation by name.
   *
   * @param name - Name of the animation clip to play
   * @param loop - Whether the animation should loop. Default: true
   * @param fadeInDuration - Cross-fade duration in seconds. Default: 0 (no fade)
   * @returns The AnimationAction, or null if mixer/clip not found
   */
  playAnimation(name: string, loop: boolean = true, fadeInDuration: number = 0): THREE.AnimationAction | null {
    if (!this.mixer) return null;
    const clip = this.gltf.animations.find((c) => c.name === name);
    if (!clip) return null;

    const action = this.mixer.clipAction(clip);
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.reset();
    if (fadeInDuration > 0) {
      action.fadeIn(fadeInDuration);
    }
    action.play();
    return action;
  }

  /**
   * Stop all currently playing animations.
   */
  stopAllAnimations(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
    }
  }

  /**
   * Pause all animations.
   */
  pauseAnimations(): void {
    if (this.mixer) {
      this.mixer.timeScale = 0;
    }
  }

  /**
   * Resume paused animations.
   */
  resumeAnimations(): void {
    if (this.mixer) {
      this.mixer.timeScale = 1;
    }
  }

  /**
   * Set global playback speed for all animations.
   *
   * @param speed - Playback speed multiplier (1 = normal, 0 = paused, 2 = double speed)
   */
  setAnimationSpeed(speed: number): void {
    if (this.mixer) {
      this.mixer.timeScale = speed;
    }
  }

  /**
   * Get the current global playback speed.
   */
  getAnimationSpeed(): number {
    return this.mixer?.timeScale ?? 1;
  }

  /**
   * Update the animation mixer. Call once per frame with the frame delta time.
   *
   * @param delta - Time delta in seconds since last frame
   */
  updateAnimation(delta: number): void {
    if (this.mixer) {
      this.mixer.update(delta);
    }
  }

  /** Find a child object by name within the loaded model. */
  findChild(name: string): THREE.Object3D | undefined {
    let found: THREE.Object3D | undefined;
    this.modelRoot.traverse((object) => {
      if (object.name === name) {
        found = object;
      }
    });
    return found;
  }

  /** Find a mesh by name within the loaded model. */
  findMesh(name: string): THREE.Mesh | undefined {
    let found: THREE.Mesh | undefined;
    this.modelRoot.traverse((object) => {
      if (object instanceof THREE.Mesh && object.name === name) {
        found = object;
      }
    });
    return found;
  }

  /**
   * Replace a material on a specific mesh by name.
   * Useful for runtime material swaps (damage, highlights, etc.).
   */
  setMeshMaterial(meshName: string, material: THREE.Material | THREE.Material[]): boolean {
    const mesh = this.findMesh(meshName);
    if (!mesh) return false;

    const newMaterials = Array.isArray(material) ? material : [material];

    // Untrack and dispose the replaced material (and its textures) when we
    // own resources — unless another mesh in this model, or the incoming
    // material, still references it/them.
    if (this.ownsResources && mesh.material) {
      const stillUsedMaterials = new Set<THREE.Material>();
      this.modelRoot.traverse((object) => {
        if (object instanceof THREE.Mesh && object !== mesh) {
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          for (const mat of mats) stillUsedMaterials.add(mat);
        }
      });
      const stillUsedTextures = new Set<THREE.Texture>();
      for (const mat of [...stillUsedMaterials, ...newMaterials]) {
        for (const texture of materialTextures(mat)) stillUsedTextures.add(texture);
      }

      const oldMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const seen = new Set<THREE.Material>();
      for (const mat of oldMaterials) {
        if (seen.has(mat) || stillUsedMaterials.has(mat) || newMaterials.includes(mat)) continue;
        seen.add(mat);
        for (const texture of materialTextures(mat)) {
          if (stillUsedTextures.has(texture)) continue;
          if (this.resourceTracker) ResourceTrackerHelpers.untrackTexture(this.resourceTracker, texture);
          texture.dispose();
        }
        if (this.resourceTracker) ResourceTrackerHelpers.untrackMaterial(this.resourceTracker, mat);
        mat.dispose();
      }
    }

    mesh.material = material;

    // Track new material's textures in ResourceTracker
    if (this.ownsResources && material) {
      for (const mat of newMaterials) {
        if (this.resourceTracker && this.resourceTracker.enabled) {
          ResourceTrackerHelpers.trackMaterial(this.resourceTracker, mat, mesh.name || "ModelMaterial");
          this._trackMaterialTextures(mat, mesh.name || "Model");
        }
      }
    }

    return true;
  }

  protected override onDispose(): void {
    // Dispose AnimationMixer first
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.modelRoot);
      // AnimationMixer has no dispose method in current Three.js versions,
      // but we clear actions and uncache the root to prevent memory leaks.
    }

    if (!this.ownsResources) return;

    // Geometries, materials, and their textures, each exactly once.
    disposeObjectResources(this.modelRoot, this.resourceTracker);
    this._trackedBy = null;
    // Detach from the container so a disposed node retains no scene and the
    // load result can be inspected/reused without a stale parent.
    this.modelRoot.removeFromParent();
  }

  /**
   * Update the animation mixer each frame.
   * Called automatically by the Node3D update lifecycle.
   */
  protected override onUpdate(dt: number): void {
    this.updateAnimation(dt);
  }
}