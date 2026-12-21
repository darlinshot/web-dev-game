/**
 * InputBuffer — preserves gameplay action edge events across fixed-step updates.
 *
 * Problem: Input is sampled at render frame rate (variable), but gameplay runs at
 * fixed timestep (60Hz). Edge events (wasPressed) only last one render frame,
 * which can cause missed inputs when fixed steps outpace render frames, or when
 * input occurs between render frames.
 *
 * Solution: Buffer edge events with a configurable TTL so fixed steps can
 * consume them reliably. Actions are pushed immediately when detected and
 * expire after a configurable TTL.
 *
 * Does NOT buffer continuous state (isActive/sprint/movement) — only edge events.
 */

import type { InputIntent } from "./PlayerInput.ts";

/** An action entry in the buffer. */
export interface BufferedAction {
  /** The gameplay intent (interact, hide, cancel). */
  intent: InputIntent;
  /** Simulation time when the action was pushed (seconds). */
  pushedAt: number;
  /** Whether this action has been consumed. */
  consumed: boolean;
}

/** Configuration for a specific action's buffering behavior. */
export interface ActionBufferConfig {
  /** Maximum time (seconds) to keep the action in buffer before expiring. */
  ttl: number;
  /** Whether to allow multiple queued presses of the same action. */
  allowMultiple: boolean;
}

/** Default buffer configuration per action. */
export const DEFAULT_ACTION_BUFFER_CONFIG: Record<InputIntent, ActionBufferConfig> = {
  interact: { ttl: 0.5, allowMultiple: false },  // 500ms window
  hide: { ttl: 0.5, allowMultiple: false },      // 500ms window
  cancel: { ttl: 0.5, allowMultiple: false },    // 500ms window
  sprint: { ttl: 0, allowMultiple: false },      // NOT buffered (continuous state)
};

/** InputBuffer — preserves edge events across fixed-step updates. */
export class InputBuffer {
  private readonly _buffer: BufferedAction[] = [];
  private readonly _config: Record<InputIntent, ActionBufferConfig>;
  private _currentTime = 0;

  constructor(config: Partial<Record<InputIntent, ActionBufferConfig>> = {}) {
    this._config = {
      interact: config.interact ?? DEFAULT_ACTION_BUFFER_CONFIG.interact,
      hide: config.hide ?? DEFAULT_ACTION_BUFFER_CONFIG.hide,
      cancel: config.cancel ?? DEFAULT_ACTION_BUFFER_CONFIG.cancel,
      sprint: config.sprint ?? DEFAULT_ACTION_BUFFER_CONFIG.sprint,
    };
  }

  /** Update the buffer's simulation time and expire old entries. */
  update(currentTime: number): void {
    this._currentTime = currentTime;
    // Remove expired or consumed entries
    let writeIndex = 0;
    for (let i = 0; i < this._buffer.length; i++) {
      const action = this._buffer[i];
      const config = this._config[action.intent];
      const expired = config.ttl > 0 && currentTime - action.pushedAt > config.ttl;
      if (!action.consumed && !expired) {
        this._buffer[writeIndex++] = action;
      }
    }
    this._buffer.length = writeIndex;
  }

  /** Push an edge event into the buffer. Called when wasPressed is detected. */
  push(intent: InputIntent, time?: number): void {
    const config = this._config[intent];
    if (!config || config.ttl <= 0) return; // Not buffered

    const pushedAt = time ?? this._currentTime;

    // Check for duplicate if not allowed
    if (!config.allowMultiple) {
      for (const action of this._buffer) {
        if (action.intent === intent && !action.consumed) {
          // Already have an unconsumed press of this action; refresh timestamp
          action.pushedAt = pushedAt;
          return;
        }
      }
    }

    this._buffer.push({
      intent,
      pushedAt,
      consumed: false,
    });
  }

  /** Check if an action is available in the buffer (not consumed, not expired). */
  has(intent: InputIntent): boolean {
    return this._buffer.some(
      (a) => a.intent === intent && !a.consumed,
    );
  }

  /**
   * Consume an action from the buffer.
   * Returns true if the action was found and consumed.
   */
  consume(intent: InputIntent): boolean {
    for (const action of this._buffer) {
      if (action.intent === intent && !action.consumed) {
        action.consumed = true;
        return true;
      }
    }
    return false;
  }

  /** Get the remaining time before an action expires (seconds). Returns 0 if not found. */
  getRemainingTime(intent: InputIntent): number {
    for (const action of this._buffer) {
      if (action.intent === intent && !action.consumed) {
        const config = this._config[intent];
        if (config.ttl <= 0) return 0;
        const remaining = config.ttl - (this._currentTime - action.pushedAt);
        return Math.max(0, Math.min(config.ttl, remaining));
      }
    }
    return 0;
  }

  /** Clear a specific action from the buffer. */
  clear(intent: InputIntent): void {
    let writeIndex = 0;
    for (let i = 0; i < this._buffer.length; i++) {
      if (this._buffer[i].intent !== intent) {
        this._buffer[writeIndex++] = this._buffer[i];
      }
    }
    this._buffer.length = writeIndex;
  }

  /** Clear all actions from the buffer. */
  clearAll(): void {
    this._buffer.length = 0;
  }

  /** Get count of buffered actions (for debugging). */
  get size(): number {
    return this._buffer.filter((a) => !a.consumed).length;
  }

  /** Get all buffered actions (for debugging). */
  getActions(): ReadonlyArray<BufferedAction> {
    return this._buffer;
  }
}

/**
 * Integration helper: Creates an InputBuffer and connects it to PlayerInput.
 * Call `checkAndPush` each frame (or fixed step) to detect new presses and buffer them.
 */
export function createInputBufferIntegration(
  buffer: InputBuffer,
  playerInput: { wasPressed(intent: string): boolean },
  intents: InputIntent[] = ["interact", "hide", "cancel"],
): { checkAndPush: (time: number) => void } {
  return {
    checkAndPush(time: number): void {
      for (const intent of intents) {
        if (playerInput.wasPressed(intent)) {
          buffer.push(intent, time);
        }
      }
    },
  };
}