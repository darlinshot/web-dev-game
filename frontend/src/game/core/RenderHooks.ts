import * as THREE from "three";

/**
 * Minimal render hook registry for SceneTree.
 *
 * Provides pre-render and post-render extension points for future
 * rendering features (e.g., post-processing, debug visualization).
 * Currently unused; implemented as a forward-compatible extension point.
 */
export type RenderHookCallback = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => void;

interface HookEntry {
  callback: RenderHookCallback;
  removed: boolean;
}

export class RenderHooks {
  private readonly _preRenderHooks: HookEntry[] = [];
  private readonly _postRenderHooks: HookEntry[] = [];

  /**
   * Register a pre-render callback.
   * Called before `renderer.render(scene, camera)`.
   * Use for: custom render target setup, pre-pass effects.
   */
  onPreRender(callback: RenderHookCallback): () => void {
    const entry: HookEntry = { callback, removed: false };
    this._preRenderHooks.push(entry);
    return () => {
      entry.removed = true;
    };
  }

  /**
   * Register a post-render callback.
   * Called after `renderer.render(scene, camera)`.
   * Use for: post-processing, debug overlays, screenshot capture.
   */
  onPostRender(callback: RenderHookCallback): () => void {
    const entry: HookEntry = { callback, removed: false };
    this._postRenderHooks.push(entry);
    return () => {
      entry.removed = true;
    };
  }

  /**
   * Remove a specific callback from both pre and post render hooks.
   * Returns true if the callback was found and removed.
   */
  remove(callback: RenderHookCallback): boolean {
    let found = false;
    for (const entry of this._preRenderHooks) {
      if (entry.callback === callback) {
        entry.removed = true;
        found = true;
      }
    }
    for (const entry of this._postRenderHooks) {
      if (entry.callback === callback) {
        entry.removed = true;
        found = true;
      }
    }
    return found;
  }

  /**
   * Clear all hooks. Called during SceneTree disposal.
   */
  clear(): void {
    this._preRenderHooks.length = 0;
    this._postRenderHooks.length = 0;
  }

  /**
   * Execute all pre-render hooks.
   * Called by SceneTree before rendering.
   */
  _firePreRender(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    this._fireHooks(this._preRenderHooks, renderer, scene, camera);
  }

  /**
   * Execute all post-render hooks.
   * Called by SceneTree after rendering.
   */
  _firePostRender(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    this._fireHooks(this._postRenderHooks, renderer, scene, camera);
  }

  private _fireHooks(
    hooks: HookEntry[],
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void {
    // Snapshot to allow safe removal during dispatch
    const snapshot = hooks.slice();
    for (const entry of snapshot) {
      if (entry.removed) continue;
      try {
        entry.callback(renderer, scene, camera);
      } catch (error) {
        // Isolate errors; log but continue other hooks
        console.error("RenderHooks: callback error", error);
      }
    }
    // Clean up removed entries
    if (hooks.some((e) => e.removed)) {
      this._cleanup(hooks);
    }
  }

  private _cleanup(hooks: HookEntry[]): void {
    let writeIndex = 0;
    for (let i = 0; i < hooks.length; i++) {
      if (!hooks[i].removed) {
        hooks[writeIndex++] = hooks[i];
      }
    }
    hooks.length = writeIndex;
  }

  /** Number of registered pre-render hooks (for debugging). */
  get preRenderCount(): number {
    return this._preRenderHooks.filter((e) => !e.removed).length;
  }

  /** Number of registered post-render hooks (for debugging). */
  get postRenderCount(): number {
    return this._postRenderHooks.filter((e) => !e.removed).length;
  }
}