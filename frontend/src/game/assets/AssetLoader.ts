import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { SceneTree } from "../core/SceneTree";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ResourceTrackerHelpers } from "../core/ResourceTracker";

/** Internal interface for GLTF loader (allows mocking in tests). */
interface GLTFLoaderInterface {
  loadAsync(url: string): Promise<GLTF>;
  setPath?(path: string): void;
  setDRACOLoader?(loader: DRACOLoader): void;
}

/** Result of a successful GLTF load. */
export interface GLTFLoadResult {
  /** The root Three.js Group containing the loaded scene. */
  scene: THREE.Group;
  /** All animations found in the GLTF. */
  animations: THREE.AnimationClip[];
  /** The parsed GLTF object (cameras, scenes, etc.). */
  gltf: GLTF;
  /** Original URL that was loaded. */
  url: string;
}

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

/** One in-flight load. Several entries may share a URL (concurrent loads). */
interface PendingLoad {
  controller: AbortController;
  /** Set by cancel/dispose before rejecting, so a late-arriving load is disposed. */
  cancelled: boolean;
  reject: (error: Error) => void;
}

/** Options for loading a GLTF/GLB asset. */
export interface AssetLoadOptions {
  /** Base URL for resolving relative paths (textures, draco, etc.). */
  baseUrl?: string;
  /** Optional DRACO decoder path for compressed meshes. */
  dracoDecoderPath?: string;
  /** Whether to automatically compute bounding boxes for the loaded scene. */
  computeBounds?: boolean;
}

/**
 * Asynchronous GLTF/GLB asset loader.
 *
 * Uses Three.js GLTFLoader with optional DRACO compression support.
 * Integrates with SceneTree's resource tracker for development leak detection.
 */
export class AssetLoader {
  private readonly loader: GLTFLoaderInterface;
  private readonly dracoLoader: DRACOLoader | null = null;
  private readonly _resourceTracker: SceneTree["resourceTracker"] | null = null;
  private readonly baseUrl: string;
  private readonly computeBounds: boolean;

  private _disposed = false;
  private _pendingLoads = new Map<string, Set<PendingLoad>>();

  /** The ResourceTracker this loader reports allocations to (may be null). */
  get resourceTracker(): SceneTree["resourceTracker"] | null {
    return this._resourceTracker;
  }

  constructor(
    resourceTracker: SceneTree["resourceTracker"] | null = null,
    options: AssetLoadOptions & { _loader?: GLTFLoaderInterface } = {},
  ) {
    this._resourceTracker = resourceTracker;
    this.baseUrl = options.baseUrl ?? "";
    this.computeBounds = options.computeBounds ?? true;

    if (options._loader) {
      this.loader = options._loader;
    } else {
      const realLoader = new GLTFLoader();
      this.loader = realLoader;

      // Set up DRACO loader if path provided
      if (options.dracoDecoderPath) {
        this.dracoLoader = new DRACOLoader();
        this.dracoLoader.setDecoderPath(options.dracoDecoderPath);
        realLoader.setDRACOLoader(this.dracoLoader);
      }

      // Set base path for relative resource resolution
      if (this.baseUrl) {
        realLoader.setPath(this.baseUrl);
      }
    }
  }

  /**
   * Load a GLTF/GLB asset from a URL.
   *
   * @param url - URL to the .gltf or .glb file (relative to baseUrl or absolute)
   * @returns Promise resolving to the loaded GLTF result
   * @throws If the asset fails to load or the loader is disposed
   */
  async load(url: string): Promise<GLTFLoadResult> {
    if (this._disposed) {
      throw new Error("AssetLoader has been disposed");
    }

    const fullUrl = this._resolveUrl(url);
    const entry: PendingLoad = {
      controller: new AbortController(),
      cancelled: false,
      reject: () => undefined, // replaced synchronously below, before any await
    };

    // Start the underlying load first: a synchronous throw here propagates
    // as a rejection with no pending entry left behind.
    const underlying = this.loader.loadAsync(fullUrl);

    // Rejected early by cancelLoad/cancelAllLoads/dispose. If the underlying
    // load still completes afterwards, the handler below disposes its
    // resources instead of leaking a GLTF nobody owns.
    const loadPromise = new Promise<GLTF>((resolve, reject) => {
      entry.reject = reject;
      underlying.then((gltf) => {
        if (entry.cancelled) {
          this._disposeGLTF(gltf);
          return;
        }
        resolve(gltf);
      }, reject);
    });
    this._addPending(fullUrl, entry);

    try {
      const gltf = await loadPromise;

      if (entry.cancelled) {
        // Cancelled after the underlying load resolved but before this
        // continuation ran: the promise above already resolved, so dispose
        // here (exactly once — the handler above only disposes when it
        // observes `cancelled` itself).
        this._disposeGLTF(gltf);
        throw new Error(`Load cancelled: ${url}`);
      }

      const result: GLTFLoadResult = {
        scene: gltf.scene,
        animations: gltf.animations,
        gltf,
        url: fullUrl,
      };

      // Track resources for leak detection
      this._trackGLTFResources(gltf);

      // Compute bounds if requested
      if (this.computeBounds) {
        this._computeSceneBounds(gltf.scene);
      }

      return result;
    } finally {
      this._removePending(fullUrl, entry);
    }
  }

  /** Resolve `url` against the base URL, falling back to plain joining. */
  private _resolveUrl(url: string): string {
    if (!this.baseUrl) return url;
    try {
      return new URL(url, this.baseUrl).href;
    } catch {
      return this.baseUrl.endsWith("/") ? `${this.baseUrl}${url}` : `${this.baseUrl}/${url}`;
    }
  }

  private _addPending(fullUrl: string, entry: PendingLoad): void {
    let entries = this._pendingLoads.get(fullUrl);
    if (!entries) {
      entries = new Set<PendingLoad>();
      this._pendingLoads.set(fullUrl, entries);
    }
    entries.add(entry);
  }

  private _removePending(fullUrl: string, entry: PendingLoad): void {
    const entries = this._pendingLoads.get(fullUrl);
    if (!entries) return;
    entries.delete(entry);
    if (entries.size === 0) this._pendingLoads.delete(fullUrl);
  }

  /**
   * Load multiple GLTF/GLB assets concurrently.
   *
   * @param urls - Array of URLs to load
   * @returns Array of results in the same order as input URLs
   */
  async loadAll(urls: string[]): Promise<GLTFLoadResult[]> {
    const successes: GLTFLoadResult[] = [];
    let failed = false;
    const tracked = urls.map((url) =>
      this.load(url).then((result) => {
        // A sibling already failed: nobody will own this result, dispose it.
        if (failed) {
          this._disposeGLTF(result.gltf);
        } else {
          successes.push(result);
        }
        return result;
      }),
    );
    try {
      return await Promise.all(tracked);
    } catch (error) {
      failed = true;
      for (const url of urls) this.cancelLoad(url);
      for (const result of successes) this._disposeGLTF(result.gltf);
      throw error;
    }
  }

  /**
   * Cancel a pending load by URL.
   *
   * @param url - URL of the load to cancel
   * @returns true if a pending load was found and cancelled
   */
  cancelLoad(url: string): boolean {
    const fullUrl = this._resolveUrl(url);
    const entries = this._pendingLoads.get(fullUrl);
    if (!entries || entries.size === 0) return false;
    // Cancel every in-flight load of this URL (concurrent loads share a key).
    for (const entry of [...entries]) {
      entry.cancelled = true;
      entry.controller.abort();
      entry.reject(new Error(`Load cancelled: ${url}`));
    }
    this._pendingLoads.delete(fullUrl);
    return true;
  }

  /**
   * Cancel all pending loads. Loads that still complete afterwards have
   * their resources disposed by the load() continuation handlers.
   */
  cancelAllLoads(): void {
    for (const entries of this._pendingLoads.values()) {
      for (const entry of entries) {
        entry.cancelled = true;
        entry.controller.abort();
        entry.reject(new Error("Load cancelled: AssetLoader disposed"));
      }
    }
    this._pendingLoads.clear();
  }

  /**
   * Check if the loader has been disposed.
   */
  get disposed(): boolean {
    return this._disposed;
  }

  /**
   * Dispose the loader and cancel all pending loads.
   * This does not dispose already-loaded assets (those are owned by the nodes using them).
   */
  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;

    this.cancelAllLoads();

    if (this.dracoLoader) {
      this.dracoLoader.dispose();
    }

    // GLTFLoader has no dispose method. Keep the reference (typed
    // non-nullable): _disposed rejects new loads, and in-flight loads are
    // cancelled above so their late arrivals are disposed, not leaked.
  }

  /** Track GLTF resources in the resource tracker. */
  private _trackGLTFResources(gltf: GLTF): void {
    const tracker = this._resourceTracker;
    if (!tracker || !tracker.enabled) return;

    gltf.scene.traverse((object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh) {
        if (object.geometry) {
          ResourceTrackerHelpers.trackGeometry(tracker, object.geometry, object.name || "GLTFGeometry");
        }
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            ResourceTrackerHelpers.trackMaterial(tracker, material, object.name || "GLTFMaterial");
          }
        }
      }
    });

    // Track all texture types from materials (including PBR texture maps)
    gltf.scene.traverse((object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh && object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          this._trackMaterialTextures(material, object.name || "GLTF");
        }
      }
    });
  }

  /** Track all texture maps from a material. */
  private _trackMaterialTextures(material: THREE.Material, prefix: string): void {
    const tracker = this._resourceTracker;
    if (!tracker || !tracker.enabled) return;

    const record = material as unknown as Record<string, unknown>;
    for (const key of TEXTURE_MAP_KEYS) {
      const value = record[key];
      if (value instanceof THREE.Texture) {
        // Set proper color space for different texture types
        this._setTextureColorSpace(key, value);
        ResourceTrackerHelpers.trackTexture(tracker, value, `${prefix}_${key}`);
      }
    }
  }

  /** Set appropriate color space for texture based on its usage. */
  private _setTextureColorSpace(key: string, texture: THREE.Texture): void {
    // Base color, emissive, light, environment maps should use sRGB
    // Normal, roughness, metalness, AO, alpha, specular, clearcoat, sheen, iridescence, transmission, thickness should use linear
    const sRGBTextures = new Set(["map", "emissiveMap", "lightMap", "envMap"]);
    if (sRGBTextures.has(key)) {
      texture.colorSpace = THREE.SRGBColorSpace;
    } else {
      texture.colorSpace = THREE.LinearSRGBColorSpace;
    }
  }

  /** Compute bounding boxes for all meshes in the scene. */
  private _computeSceneBounds(scene: THREE.Group): void {
    scene.traverse((object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.computeBoundingBox();
        object.geometry.computeBoundingSphere();
      }
    });
  }

  /**
   * Dispose all resources from a loaded GLTF exactly once each (geometry,
   * materials, and their textures), untracking them first when present.
   * Used for loads nobody ended up owning (cancelled/disposed/failed batch).
   */
  private _disposeGLTF(gltf: GLTF): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    gltf.scene.traverse((object: THREE.Object3D) => {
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

    const tracker = this._resourceTracker;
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

    // Note: GLTFLoader caches parsed data internally; we don't clear that cache
    // as it may be shared across loads. The scene graph disposal is sufficient.
  }
}

/**
 * Create an AssetLoader configured for the current SceneTree.
 * Convenience factory for level code.
 */
export function createAssetLoader(tree: SceneTree, options: AssetLoadOptions = {}): AssetLoader {
  return new AssetLoader(tree.resourceTracker, options);
}