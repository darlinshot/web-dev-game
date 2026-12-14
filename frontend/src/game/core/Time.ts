/**
 * Centralized time service for the game runtime.
 *
 * Provides a read-only view of the current frame's timing information.
 * All values are updated by SceneTree during its fixed-step loop.
 */
export class Time {
  /** Fixed timestep in seconds (e.g., 1/60). Constant after construction. */
  readonly fixedDelta: number;

  /** Maximum frame delta in seconds (clamp for spiral-of-death protection). */
  readonly maxDelta: number;

  /** Maximum fixed substeps per frame. */
  readonly maxFixedSubsteps: number;

  /** Time elapsed since the runtime started, in seconds. */
  private _elapsed = 0;

  /** Frame delta time for the current frame, in seconds (clamped to maxDelta). */
  private _frameDelta = 0;

  /** Number of frames rendered since start. */
  private _frameCount = 0;

  /** Whether the simulation is currently paused. */
  private _paused = false;

  /** Accumulator for fixed-step integration (internal, for debugging). */
  private _accumulator = 0;

  /** Number of fixed steps executed in the current frame (0 when paused). */
  private _fixedStepsThisFrame = 0;

  constructor(options: {
    fixedDelta: number;
    maxDelta: number;
    maxFixedSubsteps: number;
  }) {
    this.fixedDelta = options.fixedDelta;
    this.maxDelta = options.maxDelta;
    this.maxFixedSubsteps = options.maxFixedSubsteps;
  }

  /** Total elapsed time since start(), in seconds. */
  get elapsed(): number {
    return this._elapsed;
  }

  /** Frame delta time for the current frame, in seconds (clamped to maxDelta). */
  get frameDelta(): number {
    return this._frameDelta;
  }

  /** Number of frames rendered since start(). */
  get frameCount(): number {
    return this._frameCount;
  }

  /** Whether the simulation is currently paused. */
  get paused(): boolean {
    return this._paused;
  }

  /** Current accumulator value (for debugging fixed-step behavior). */
  get accumulator(): number {
    return this._accumulator;
  }

  /** Number of fixed steps executed in the most recent frame. */
  get fixedStepsThisFrame(): number {
    return this._fixedStepsThisFrame;
  }

  /** Called by SceneTree at the start of each frame before updates. */
  _beginFrame(frameDelta: number, paused: boolean): void {
    this._frameDelta = frameDelta;
    this._paused = paused;
    this._fixedStepsThisFrame = 0;

    if (!paused) {
      this._elapsed += frameDelta;
      this._frameCount += 1;
    }
  }

  /** Called by SceneTree for each fixed step executed this frame. */
  _recordFixedStep(): void {
    this._fixedStepsThisFrame += 1;
  }

  /** Called by SceneTree to update the accumulator value. */
  _setAccumulator(value: number): void {
    this._accumulator = value;
  }

  /** Reset all time state (called on start()). */
  _reset(): void {
    this._elapsed = 0;
    this._frameDelta = 0;
    this._frameCount = 0;
    this._accumulator = 0;
    this._fixedStepsThisFrame = 0;
    this._paused = false;
  }
}