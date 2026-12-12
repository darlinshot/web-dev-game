import { SceneTree } from "./core/SceneTree";
import type { SceneTreeOptions } from "./core/SceneTree";
import { buildTestLevel } from "./levels/TestLevel";

/**
 * Explicit boundary between the React UI and the Three.js runtime.
 *
 * React owns menus/HUD/navigation; this object owns the engine lifetime and
 * exposes only the operations the UI needs. Keeping the interface small makes
 * it hard for UI state changes to accidentally rebuild the renderer.
 */
export interface GameSession {
  readonly paused: boolean;
  readonly disposed: boolean;
  /** Start the render/update loop. Idempotent. */
  start(): void;
  /** Freeze simulation while continuing to render the final frame. */
  pause(): void;
  /** Resume simulation after a pause. */
  resume(): void;
  /** Request pointer lock so first-person mouse look works. */
  requestPointerLock(): void;
  /** Stop the loop and release every engine-owned resource. Idempotent. */
  dispose(): void;
}

/**
 * Create the demo level and return a controllable session.
 *
 * The session does not auto-start: the UI decides when the shift begins.
 */
export function createGameSession(
  container: HTMLElement,
  options: SceneTreeOptions = {},
): GameSession {
  const tree = new SceneTree(container, options);
  try {
    buildTestLevel(tree);
  } catch (error) {
    // Don't leave a canvas/WebGL context behind if level construction fails.
    tree.dispose();
    throw error;
  }

  let disposed = false;

  return {
    get paused() {
      return tree.paused;
    },
    get disposed() {
      return disposed;
    },
    start(): void {
      if (disposed) return;
      tree.start();
    },
    pause(): void {
      if (disposed) return;
      tree.paused = true;
      tree.input.exitPointerLock();
    },
    resume(): void {
      if (disposed) return;
      tree.paused = false;
      // Resume is triggered by a user gesture (button/key), so re-acquiring
      // pointer lock here restores mouse look after the pause menu.
      tree.input.requestPointerLock();
    },
    requestPointerLock(): void {
      if (disposed) return;
      tree.input.requestPointerLock();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tree.dispose();
    },
  };
}
