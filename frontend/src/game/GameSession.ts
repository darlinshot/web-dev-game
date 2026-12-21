import { World } from "./core/World.ts";
import { init as initPhysics } from "./core/Physics.ts";
import { buildTestLevel } from "./levels/TestLevel.ts";
import type { ObjectiveSnapshot } from "./objectives/objectiveTracker.ts";

export interface MouseSensitivityOptions {
  mouseSensitivityX?: number;
  mouseSensitivityY?: number;
  invertMouseY?: boolean;
  brightness?: number;
}

export interface GameSessionOptions extends MouseSensitivityOptions {
  fixedDelta?: number;
  maxFixedSubsteps?: number;
  maxDelta?: number;
  trackResources?: boolean;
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
  /** Set screen brightness multiplier (0.5–1.5). Applied immediately. */
  setBrightness(value: number): void;
  /** Stop the loop and release every engine-owned resource. Idempotent. */
  dispose(): void;
  /** DEBUG: Access to the internal runtime World for diagnostics. */
  readonly debugTree?: World;
}

/**
 * Create the demo level and return a controllable session.
 *
 * Rapier is initialized before the runtime is created; the session does not
 * auto-start, so the UI decides when the shift begins.
 */
export async function createGameSession(
  container: HTMLElement,
  options: GameSessionOptions = {},
): Promise<GameSession> {
  await initPhysics();

  let world: World | undefined;
  let disposed = false;
  let hintCallback: (description: string | null) => void = () => {};
  let objectiveCallback: (snapshot: ObjectiveSnapshot | null) => void = () => {};
  let latestObjectiveSnapshot: ObjectiveSnapshot | null = null;

  try {
    world = new World("NightShift", container);
    world.resourceTracker.setEnabled(options.trackResources ?? false);
    world.fixedDelta = options.fixedDelta ?? 1 / 60;
    world.maxFixedSubstep = options.maxFixedSubsteps ?? 5;
    world.maxDelta = options.maxDelta ?? 0.1;
    world.mouseSensitivityX = options.mouseSensitivityX ?? 1;
    world.mouseSensitivityY = options.mouseSensitivityY ?? 1;
    world.invertMouseY = options.invertMouseY ?? false;
    world.setBrightness(options.brightness ?? 1);
    buildTestLevel(
      world,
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
    world?.dispose();
    throw error;
  }

  const runtime = world;
  return {
    get paused() {
      return runtime.paused;
    },
    get disposed() {
      return disposed;
    },
    get debugTree() {
      return runtime;
    },
    start(): void {
      if (disposed) return;
      runtime.start();
    },
    pause(): void {
      if (disposed) return;
      runtime.paused = true;
      runtime.input?.exitPointerLock();
      runtime.clearInputBuffers();
    },
    resume(): void {
      if (disposed) return;
      runtime.paused = false;
      runtime.clearInputBuffers();
      // Resume is triggered by a user gesture, so re-acquiring pointer lock
      // here restores mouse look after the pause menu.
      runtime.input?.requestPointerLock();
    },
    requestPointerLock(): void {
      if (disposed) return;
      runtime.input?.requestPointerLock();
    },
    setBrightness(value: number): void {
      if (disposed) return;
      runtime.setBrightness(value);
    },
    setInteractionHintCallback(callback: (description: string | null) => void): void {
      if (disposed) return;
      hintCallback = callback;
    },
    setObjectiveCallback(callback: (snapshot: ObjectiveSnapshot | null) => void): void {
      if (disposed) return;
      objectiveCallback = callback;
      if (latestObjectiveSnapshot !== null) callback(latestObjectiveSnapshot);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      runtime.dispose();
    },
  };
}
