/**
 * Three.js Resource Tracker — development/debugging aid.
 *
 * Tracks allocations and disposals of Three.js GPU resources to help
 * identify leaks. Does NOT change ownership or disposal logic — that
 * remains the responsibility of each node (via onDispose).
 *
 * Enable by passing `trackResources: true` to SceneTreeOptions
 * (or construct manually for custom tracking).
 */

import * as THREE from "three";

export interface ResourceInfo {
  type: "geometry" | "material" | "texture" | "renderTarget" | "other";
  uuid: string;
  name: string;
  allocatedAt: string; // ISO timestamp
  disposedAt?: string;
  stack?: string;
}

export interface ResourceTrackerOptions {
  /** Capture allocation stack traces (slower, more detailed). */
  captureStacks?: boolean;
  /** Maximum number of tracked resources (oldest removed). */
  maxEntries?: number;
}

/**
 * Centralized tracker for Three.js resource lifecycle.
 */
export class ResourceTracker {
  private readonly _resources = new Map<string, ResourceInfo>();
  private readonly _options: Required<ResourceTrackerOptions>;
  private _enabled = false;

  constructor(options: ResourceTrackerOptions = {}) {
    this._options = {
      captureStacks: options.captureStacks ?? false,
      maxEntries: options.maxEntries ?? 10000,
    };
  }

  /** Whether tracking is currently enabled. */
  get enabled(): boolean {
    return this._enabled;
  }

  /** Enable or disable tracking. When disabled, existing records are preserved. */
  setEnabled(enabled: boolean): void {
    this._enabled = enabled;
  }

  /** Record a new resource allocation. */
  track(
    resource: THREE.BufferGeometry | THREE.Material | THREE.Texture | THREE.WebGLRenderTarget | object,
    type: ResourceInfo["type"],
    name?: string,
  ): void {
    if (!this._enabled) return;

    // Use Three.js object's uuid if available, otherwise generate one
    const uuid = (resource as THREE.Object3D).uuid ?? crypto.randomUUID();
    const info: ResourceInfo = {
      type,
      uuid,
      name: name ?? (resource as THREE.Object3D).name ?? type,
      allocatedAt: new Date().toISOString(),
      stack: this._options.captureStacks ? new Error().stack : undefined,
    };

    // Evict oldest if at capacity
    if (this._resources.size >= this._options.maxEntries) {
      const firstKey = this._resources.keys().next().value;
      if (firstKey) this._resources.delete(firstKey);
    }

    this._resources.set(uuid, info);
  }

  /** Record a resource disposal. */
  untrack(resource: THREE.BufferGeometry | THREE.Material | THREE.Texture | THREE.WebGLRenderTarget | object): void {
    if (!this._enabled) return;

    const uuid = (resource as THREE.Object3D).uuid;
    if (!uuid) return;

    const info = this._resources.get(uuid);
    if (info) {
      info.disposedAt = new Date().toISOString();
      // Keep for leak reporting; could also delete to save memory
    }
  }

  /** Get all tracked resources. */
  getResources(): ResourceInfo[] {
    return Array.from(this._resources.values());
  }

  /** Get currently allocated (not disposed) resources. */
  getActiveResources(): ResourceInfo[] {
    return this.getResources().filter((r) => !r.disposedAt);
  }

  /** Get count of active resources by type. */
  getActiveCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      geometry: 0,
      material: 0,
      texture: 0,
      renderTarget: 0,
      other: 0,
    };
    for (const r of this.getActiveResources()) {
      counts[r.type]++;
    }
    return counts;
  }

  /** Get potentially leaked resources (allocated but not disposed after threshold). */
  getPotentialLeaks(maxAgeMs: number = 60000): ResourceInfo[] {
    const now = Date.now();
    return this.getResources().filter(
      (r) => !r.disposedAt && now - new Date(r.allocatedAt).getTime() > maxAgeMs,
    );
  }

  /** Clear all tracking data. */
  clear(): void {
    this._resources.clear();
  }

  /** Generate a summary report string. */
  report(): string {
    const active = this.getActiveResources();
    const counts = this.getActiveCounts();
    const leaks = this.getPotentialLeaks();

    let out = "=== ResourceTracker Report ===\n";
    out += `Tracked total: ${this._resources.size}\n`;
    out += `Active: ${active.length} (geo: ${counts.geometry}, mat: ${counts.material}, tex: ${counts.texture}, rt: ${counts.renderTarget}, other: ${counts.other})\n`;
    out += `Potential leaks (>60s): ${leaks.length}\n`;

    if (leaks.length > 0) {
      out += "\nPotential leaks:\n";
      for (const leak of leaks.slice(0, 10)) {
        out += `  ${leak.type} "${leak.name}" (${leak.uuid.slice(0, 8)}) at ${leak.allocatedAt}\n`;
        if (leak.stack) {
          out += `    ${leak.stack.split("\n").slice(1, 4).join("\n    ")}\n`;
        }
      }
      if (leaks.length > 10) out += `  ... and ${leaks.length - 10} more\n`;
    }

    return out;
  }
}

/**
 * Convenience helpers for common resource types.
 */
export const ResourceTrackerHelpers = {
  trackGeometry(tracker: ResourceTracker, geometry: THREE.BufferGeometry, name?: string): void {
    tracker.track(geometry, "geometry", name ?? geometry.name ?? "BufferGeometry");
  },

  trackMaterial(tracker: ResourceTracker, material: THREE.Material, name?: string): void {
    tracker.track(material, "material", name ?? material.name ?? "Material");
  },

  trackTexture(tracker: ResourceTracker, texture: THREE.Texture, name?: string): void {
    tracker.track(texture, "texture", name ?? texture.name ?? "Texture");
  },

  trackRenderTarget(tracker: ResourceTracker, rt: THREE.WebGLRenderTarget, name?: string): void {
    tracker.track(rt, "renderTarget", name ?? "WebGLRenderTarget");
  },

  untrackGeometry(tracker: ResourceTracker, geometry: THREE.BufferGeometry): void {
    tracker.untrack(geometry);
  },

  untrackMaterial(tracker: ResourceTracker, material: THREE.Material): void {
    tracker.untrack(material);
  },

  untrackTexture(tracker: ResourceTracker, texture: THREE.Texture): void {
    tracker.untrack(texture);
  },

  untrackRenderTarget(tracker: ResourceTracker, rt: THREE.WebGLRenderTarget): void {
    tracker.untrack(rt);
  },
};