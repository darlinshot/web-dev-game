/**
 * InputMapper — Runtime key binding management and remapping.
 *
 * Extends the existing PlayerInput architecture with:
 * - Runtime remapping of action bindings
 * - Multiple keys per action (already supported by PlayerInput)
 * - Conflict detection and validation
 * - Default binding restoration
 * - Serializable configuration for settings persistence
 *
 * Does NOT own keyboard polling — delegates to PlayerInput/Input.
 */

import type { InputIntent, PlayerInputOptions } from "./PlayerInput.ts";
import { PlayerInput } from "./PlayerInput.ts";
import { loadKeyBindings, saveKeyBindings } from "../../app/keyBindings.ts";

/** Movement axes with runtime key bindings. */
export interface MovementBindings {
  left: string[];
  right: string[];
  forward: string[];
  backward: string[];
}

/** Serializable binding configuration for settings persistence. */
export interface BindingConfig {
  /** Key codes bound to each intent. */
  intents: Record<InputIntent, string[]>;
  /** Optional custom movement bindings. */
  movement?: MovementBindings;
}

/** Partial config accepted by `fromConfig`; omitted entries keep their current bindings. */
export interface BindingConfigPatch {
  intents?: Partial<Record<InputIntent, string[]>>;
  movement?: Partial<MovementBindings>;
}

/** Result of a binding change operation. */
export interface BindResult {
  /** Whether the change was applied successfully. */
  success: boolean;
  /** If not successful, reason for failure. */
  error?: string;
  /** The action that would conflict, if any. */
  conflictingAction?: InputIntent;
  /** The key code that would conflict. */
  conflictingKey?: string;
}

/** Valid key codes for keyboard input (subset of KeyboardEvent.code values). */
export const VALID_KEY_CODES = new Set<string>([
  // Letters
  "KeyA", "KeyB", "KeyC", "KeyD", "KeyE", "KeyF", "KeyG", "KeyH", "KeyI", "KeyJ",
  "KeyK", "KeyL", "KeyM", "KeyN", "KeyO", "KeyP", "KeyQ", "KeyR", "KeyS", "KeyT",
  "KeyU", "KeyV", "KeyW", "KeyX", "KeyY", "KeyZ",
  // Digits
  "Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9",
  // Function keys
  "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
  // Modifier keys
  "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight",
  // Navigation
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown",
  // Special
  "Space", "Enter", "Tab", "Escape", "Backspace", "Delete", "Insert",
  "CapsLock", "NumLock", "ScrollLock",
  // Numpad
  "Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "Numpad6", "Numpad7", "Numpad8", "Numpad9",
  "NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "NumpadDecimal", "NumpadEnter",
]);

/**
 * Default movement bindings (separate from intent bindings).
 * Kept as constant for easy reference.
 */
export const DEFAULT_MOVEMENT_BINDINGS = {
  left: ["KeyA", "ArrowLeft"] as const,
  right: ["KeyD", "ArrowRight"] as const,
  forward: ["KeyW", "ArrowUp"] as const,
  backward: ["KeyS", "ArrowDown"] as const,
};

/**
 * Default intent bindings.
 * Matches PlayerInput.DEFAULT_INTENT_BINDINGS.
 */
export const DEFAULT_INTENT_BINDINGS_CONFIG: Record<InputIntent, string[]> = {
  interact: ["KeyE"],
  sprint: ["ShiftLeft", "ShiftRight"],
  hide: ["KeyC"],
  cancel: ["Escape"],
};

/**
 * InputMapper — manages key bindings for gameplay intents and movement.
 *
 * Usage:
 *   const mapper = new InputMapper();
 *   const playerInput = mapper.createPlayerInput(input);
 *
 *   // Remap at runtime
 *   mapper.setBinding("interact", ["KeyF"]);
 *   mapper.addBinding("sprint", "ShiftRight");
 *
 *   // Persist
 *   const config = mapper.toConfig();
 *   saveSettings(config);
 *
 *   // Restore
 *   mapper.fromConfig(savedConfig);
 */
export class InputMapper {
  /** Current intent bindings (action -> key codes). */
  private _intentBindings: Record<InputIntent, string[]>;

  /** Current movement bindings. */
  private _movementBindings: MovementBindings;

  constructor(config?: BindingConfigPatch) {
    this._intentBindings = { ...DEFAULT_INTENT_BINDINGS_CONFIG };
    this._movementBindings = {
      left: [...DEFAULT_MOVEMENT_BINDINGS.left],
      right: [...DEFAULT_MOVEMENT_BINDINGS.right],
      forward: [...DEFAULT_MOVEMENT_BINDINGS.forward],
      backward: [...DEFAULT_MOVEMENT_BINDINGS.backward],
    };

    // Load from storage by default (config overrides storage)
    const stored = loadKeyBindings();
    this.fromConfig(stored);

    if (config) {
      this.fromConfig(config);
    }
  }

  /** Load key bindings from storage, overwriting current config. */
  loadFromStorage(): void {
    const stored = loadKeyBindings();
    this.fromConfig(stored);
  }

  /** Save current bindings to storage. */
  saveToStorage(): void {
    saveKeyBindings(this.toConfig());
  }

  /** Reset to defaults and save to storage. */
  resetToDefaultsAndSave(): void {
    this.resetToDefaults();
    this.saveToStorage();
  }

  /** Get current intent bindings (copy). */
  getIntentBindings(): Record<InputIntent, string[]> {
    return {
      interact: [...this._intentBindings.interact],
      sprint: [...this._intentBindings.sprint],
      hide: [...this._intentBindings.hide],
      cancel: [...this._intentBindings.cancel],
    };
  }

  /** Get current movement bindings (copy). */
  getMovementBindings(): { left: string[]; right: string[]; forward: string[]; backward: string[] } {
    return {
      left: [...this._movementBindings.left],
      right: [...this._movementBindings.right],
      forward: [...this._movementBindings.forward],
      backward: [...this._movementBindings.backward],
    };
  }

  /** Get all bindings as a serializable config. */
  toConfig(): BindingConfig {
    return {
      intents: this.getIntentBindings(),
      movement: this.getMovementBindings(),
    };
  }

  /** Restore bindings from a config object. */
  fromConfig(config: BindingConfigPatch): void {
    if (config.intents) {
      for (const intent of ["interact", "sprint", "hide", "cancel"] as InputIntent[]) {
        if (config.intents[intent]) {
          const codes = config.intents[intent];
          // Validate all codes
          const validCodes = codes.filter((code) => VALID_KEY_CODES.has(code));
          if (validCodes.length > 0) {
            this._intentBindings[intent] = validCodes;
          }
        }
      }
    }

    if (config.movement) {
      for (const axis of ["left", "right", "forward", "backward"] as const) {
        if (config.movement[axis]) {
          const codes = config.movement[axis].filter((code) => VALID_KEY_CODES.has(code));
          if (codes.length > 0) {
            this._movementBindings[axis] = codes;
          }
        }
      }
    }
  }

  /** Reset all bindings to defaults. */
  resetToDefaults(): void {
    this._intentBindings = { ...DEFAULT_INTENT_BINDINGS_CONFIG };
    this._movementBindings = {
      left: [...DEFAULT_MOVEMENT_BINDINGS.left],
      right: [...DEFAULT_MOVEMENT_BINDINGS.right],
      forward: [...DEFAULT_MOVEMENT_BINDINGS.forward],
      backward: [...DEFAULT_MOVEMENT_BINDINGS.backward],
    };
  }

  /**
   * Set the binding for an intent, replacing all existing keys.
   * Validates that the key codes are valid and don't conflict with other intents.
   */
  setBinding(intent: InputIntent, codes: string[]): BindResult {
    const validCodes = codes.filter((code) => VALID_KEY_CODES.has(code));
    if (validCodes.length === 0) {
      return { success: false, error: "No valid key codes provided" };
    }

    // Check for conflicts with other intents
    for (const otherIntent of ["interact", "sprint", "hide", "cancel"] as InputIntent[]) {
      if (otherIntent === intent) continue;
      for (const code of validCodes) {
        if (this._intentBindings[otherIntent].includes(code)) {
          return {
            success: false,
            error: `Key "${code}" is already bound to "${otherIntent}"`,
            conflictingAction: otherIntent,
            conflictingKey: code,
          };
        }
      }
    }

    // Check for conflicts with movement bindings
    for (const axis of ["left", "right", "forward", "backward"] as const) {
      for (const code of validCodes) {
        if (this._movementBindings[axis].includes(code)) {
          return {
            success: false,
            error: `Key "${code}" is already bound to movement "${axis}"`,
            conflictingAction: axis as InputIntent, // Reuse type for error reporting
            conflictingKey: code,
          };
        }
      }
    }

    this._intentBindings[intent] = validCodes;
    return { success: true };
  }

  /**
   * Add a key to an intent's binding (supports multiple keys per action).
   */
  addBinding(intent: InputIntent, code: string): BindResult {
    if (!VALID_KEY_CODES.has(code)) {
      return { success: false, error: `Invalid key code: "${code}"` };
    }

    // Check if already bound to this intent
    if (this._intentBindings[intent].includes(code)) {
      return { success: true }; // Already bound, no-op
    }

    // Check conflicts with other intents
    for (const otherIntent of ["interact", "sprint", "hide", "cancel"] as InputIntent[]) {
      if (otherIntent === intent) continue;
      if (this._intentBindings[otherIntent].includes(code)) {
        return {
          success: false,
          error: `Key "${code}" is already bound to "${otherIntent}"`,
          conflictingAction: otherIntent,
          conflictingKey: code,
        };
      }
    }

    // Check conflicts with movement
    for (const axis of ["left", "right", "forward", "backward"] as const) {
      if (this._movementBindings[axis].includes(code)) {
        return {
          success: false,
          error: `Key "${code}" is already bound to movement "${axis}"`,
          conflictingAction: axis as InputIntent,
          conflictingKey: code,
        };
      }
    }

    this._intentBindings[intent].push(code);
    return { success: true };
  }

  /**
   * Remove a key from an intent's binding.
   */
  removeBinding(intent: InputIntent, code: string): BindResult {
    const index = this._intentBindings[intent].indexOf(code);
    if (index === -1) {
      return { success: false, error: `Key "${code}" not bound to "${intent}"` };
    }

    // Prevent removing the last binding for an intent
    if (this._intentBindings[intent].length <= 1) {
      return { success: false, error: `Cannot remove last binding for "${intent}"` };
    }

    this._intentBindings[intent].splice(index, 1);
    return { success: true };
  }

  /**
   * Set movement binding for an axis.
   */
  setMovementBinding(axis: "left" | "right" | "forward" | "backward", codes: string[]): BindResult {
    const validCodes = codes.filter((code) => VALID_KEY_CODES.has(code));
    if (validCodes.length === 0) {
      return { success: false, error: "No valid key codes provided" };
    }

    // Check conflicts with intent bindings
    for (const intent of ["interact", "sprint", "hide", "cancel"] as InputIntent[]) {
      for (const code of validCodes) {
        if (this._intentBindings[intent].includes(code)) {
          return {
            success: false,
            error: `Key "${code}" is already bound to "${intent}"`,
            conflictingAction: intent,
            conflictingKey: code,
          };
        }
      }
    }

    // Check conflicts with other movement axes
    for (const otherAxis of ["left", "right", "forward", "backward"] as const) {
      if (otherAxis === axis) continue;
      for (const code of validCodes) {
        if (this._movementBindings[otherAxis].includes(code)) {
          return {
            success: false,
            error: `Key "${code}" is already bound to movement "${otherAxis}"`,
            conflictingAction: otherAxis as InputIntent,
            conflictingKey: code,
          };
        }
      }
    }

    this._movementBindings[axis] = validCodes;
    return { success: true };
  }

  /** Get all currently bound key codes (for UI display). */
  getAllBoundKeys(): Record<string, string[]> {
    return {
      interact: [...this._intentBindings.interact],
      sprint: [...this._intentBindings.sprint],
      hide: [...this._intentBindings.hide],
      cancel: [...this._intentBindings.cancel],
      "move-left": [...this._movementBindings.left],
      "move-right": [...this._movementBindings.right],
      "move-forward": [...this._movementBindings.forward],
      "move-backward": [...this._movementBindings.backward],
    };
  }

  /** Check if a key code is currently bound to anything. */
  isKeyBound(code: string): { bound: boolean; action?: string } {
    for (const intent of ["interact", "sprint", "hide", "cancel"] as InputIntent[]) {
      if (this._intentBindings[intent].includes(code)) {
        return { bound: true, action: intent };
      }
    }
    for (const axis of ["left", "right", "forward", "backward"] as const) {
      if (this._movementBindings[axis].includes(code)) {
        return { bound: true, action: `move-${axis}` };
      }
    }
    return { bound: false };
  }

  /**
   * Create PlayerInputOptions from current bindings.
   * Used to construct PlayerInput with current mapper configuration.
   */
  toPlayerInputOptions(): PlayerInputOptions {
    return {
      bindings: {
        interact: this._intentBindings.interact,
        sprint: this._intentBindings.sprint,
        hide: this._intentBindings.hide,
        cancel: this._intentBindings.cancel,
      },
      movementBindings: this.getMovementBindings(),
    };
  }

  /**
   * Create a new PlayerInput with current bindings.
   * Convenience method for integration.
   */
  createPlayerInput(
    source: { isDown(code: string): boolean; wasPressed(code: string): boolean; wasReleased(code: string): boolean },
  ): PlayerInput {
    return new PlayerInput(source, this.toPlayerInputOptions());
  }
}