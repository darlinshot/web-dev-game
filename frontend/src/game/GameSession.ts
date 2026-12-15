import { SceneTree } from "./core/SceneTree";
import type { SceneTreeOptions } from "./core/SceneTree";
import { buildTestLevel } from "./levels/TestLevel";
import type { ObjectiveSnapshot } from "./objectives/objectiveTracker";

export interface MouseSensitivityOptions {
  mouseSensitivityX?: number;
  mouseSensitivityY?: number;
  invertMouseY?: boolean;
}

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
  /** Set callback for interaction hints (description string or null). */
  setInteractionHintCallback(callback: (description: string | null) => void): void;
  /** Set callback for objective snapshots. Replays the latest snapshot immediately upon registration. */
  setObjectiveCallback(callback: (snapshot: ObjectiveSnapshot | null) => void): void;
  /** Stop the loop and release every engine-owned resource. Idempotent. */
  dispose(): void;
  /** DEBUG: Access to the internal SceneTree for diagnostics. */
  readonly debugTree?: SceneTree;
}

/**
 * Create the demo level and return a controllable session.
 *
 * The session does not auto-start: the UI decides when the shift begins.
 */
export function createGameSession(
  container: HTMLElement,
  options: SceneTreeOptions & MouseSensitivityOptions = {},
): GameSession {
  // Declare all variables at the top to avoid temporal dead zone issues
  let disposed = false;
  let hintCallback: (description: string | null) => void = () => {};
  let objectiveCallback: (snapshot: ObjectiveSnapshot | null) => void = () => {};
  let latestObjectiveSnapshot: ObjectiveSnapshot | null = null;

  let tree: SceneTree | undefined;
  try {
    const {
      mouseSensitivityX,
      mouseSensitivityY,
      invertMouseY,
      ...sceneTreeOptions
    } = options;
    tree = new SceneTree(container, {
      ...sceneTreeOptions,
      mouseSensitivityX,
      mouseSensitivityY,
      invertMouseY,
    });
    buildTestLevel(
      tree,
      (description) => {
        hintCallback(description);
      },
      (snapshot) => {
        latestObjectiveSnapshot = snapshot;
        objectiveCallback(snapshot);
      },
    );
  } catch (error) {
    // Don't leave a canvas/WebGL context behind if level construction fails.
    tree?.dispose();
    throw error;
  }

  return {
    get paused() {
      return tree.paused;
    },
    get disposed() {
      return disposed;
    },
    get debugTree() {
      return tree;
    },
    start(): void {
      if (disposed) return;
      tree.start();
    },
    pause(): void {
      if (disposed) return;
      tree.paused = true;
      tree.input.exitPointerLock();
      tree.clearInputBuffers();
    },
    resume(): void {
      if (disposed) return;
      tree.paused = false;
      tree.clearInputBuffers();
      // Resume is triggered by a user gesture (button/key), so re-acquiring
      // pointer lock here restores mouse look after the pause menu.
      tree.input.requestPointerLock();
    },
    requestPointerLock(): void {
      if (disposed) return;
      tree.input.requestPointerLock();
    },
    setInteractionHintCallback(callback: (description: string | null) => void): void {
      if (disposed) return;
      hintCallback = callback;
    },
    setObjectiveCallback(callback: (snapshot: ObjectiveSnapshot | null) => void): void {
      if (disposed) return;
      objectiveCallback = callback;
      // Immediately replay the latest snapshot so the HUD is correct even if
      // the callback is registered after the initial snapshot was pushed.
      if (latestObjectiveSnapshot !== null) {
        callback(latestObjectiveSnapshot);
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      tree.dispose();
    },
  };
}
