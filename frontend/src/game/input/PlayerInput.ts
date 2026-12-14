/**
 * Maps raw keyboard input to gameplay intents.
 *
 * Gameplay code consumes intents (`interact`, `sprint`, `hide`, `cancel`)
 * instead of hard-coding key codes, so bindings can change without touching the
 * systems that use them. Movement is exposed as a normalized 2D vector.
 */
export type InputIntent = "interact" | "sprint" | "hide" | "cancel";

/** Minimal polling surface so the intent layer is testable without a DOM. */
export interface IntentSource {
  isDown(code: string): boolean;
  wasPressed(code: string): boolean;
  wasReleased(code: string): boolean;
}

/** A 2D vector that can be filled in place to keep hot paths allocation-light. */
export interface MutableVector2 {
  x: number;
  y: number;
}

export type IntentBindings = Readonly<Record<InputIntent, readonly string[]>>;

export type MovementBindings = Readonly<{
  left: readonly string[];
  right: readonly string[];
  forward: readonly string[];
  backward: readonly string[];
}>;

export const DEFAULT_INTENT_BINDINGS: IntentBindings = {
  interact: ["KeyE"],
  sprint: ["ShiftLeft", "ShiftRight"],
  hide: ["KeyC"],
  cancel: ["Escape"],
};

export const DEFAULT_MOVEMENT_BINDINGS: MovementBindings = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  forward: ["KeyW", "ArrowUp"],
  backward: ["KeyS", "ArrowDown"],
} as const;

export interface PlayerInputOptions {
  /** Override individual intent bindings; omitted intents keep their defaults. */
  bindings?: Partial<Record<InputIntent, readonly string[]>>;
  /** Override movement bindings; omitted axes keep their defaults. */
  movementBindings?: Partial<MovementBindings>;
}

export class PlayerInput {
  private readonly source: IntentSource;
  private readonly bindings: IntentBindings;
  private readonly movementBindings: MovementBindings;

  constructor(source: IntentSource, options: PlayerInputOptions = {}) {
    this.source = source;
    this.bindings = {
      interact: options.bindings?.interact ?? DEFAULT_INTENT_BINDINGS.interact,
      sprint: options.bindings?.sprint ?? DEFAULT_INTENT_BINDINGS.sprint,
      hide: options.bindings?.hide ?? DEFAULT_INTENT_BINDINGS.hide,
      cancel: options.bindings?.cancel ?? DEFAULT_INTENT_BINDINGS.cancel,
    };
    this.movementBindings = {
      left: options.movementBindings?.left ?? DEFAULT_MOVEMENT_BINDINGS.left,
      right: options.movementBindings?.right ?? DEFAULT_MOVEMENT_BINDINGS.right,
      forward: options.movementBindings?.forward ?? DEFAULT_MOVEMENT_BINDINGS.forward,
      backward: options.movementBindings?.backward ?? DEFAULT_MOVEMENT_BINDINGS.backward,
    };
  }

  /** Whether any key bound to the intent is currently held. */
  isActive(intent: InputIntent): boolean {
    return this.bindings[intent].some((code) => this.source.isDown(code));
  }

  /**
   * Whether any key bound to the intent was pressed during the current input
   * frame. Consume edge queries once per frame, not once per fixed substep.
   */
  wasPressed(intent: InputIntent): boolean {
    return this.bindings[intent].some((code) => this.source.wasPressed(code));
  }

  /** Whether any key bound to the intent was released during the current input frame. */
  wasReleased(intent: InputIntent): boolean {
    return this.bindings[intent].some((code) => this.source.wasReleased(code));
  }

  /**
   * Fill `out` with a normalized movement vector.
   * `x` is left/right, `y` is backward/forward (forward is positive).
   */
  readMove(out: MutableVector2): MutableVector2 {
    const x = this.axis(this.movementBindings.left, this.movementBindings.right);
    const y = this.axis(this.movementBindings.backward, this.movementBindings.forward);
    const lengthSq = x * x + y * y;
    const scale = lengthSq > 1 ? 1 / Math.sqrt(lengthSq) : 1;
    out.x = x * scale;
    out.y = y * scale;
    return out;
  }

  private axis(negativeCodes: readonly string[], positiveCodes: readonly string[]): number {
    const negative = negativeCodes.some((code) => this.source.isDown(code)) ? 1 : 0;
    const positive = positiveCodes.some((code) => this.source.isDown(code)) ? 1 : 0;
    return positive - negative;
  }
}
