/**
 * Key binding settings persistence.
 *
 * Separated from main settings to keep the architecture clean.
 * Integrates with InputMapper's BindingConfig.
 */

import type { BindingConfig } from "../game/input/InputMapper.ts";

export const KEY_BINDINGS_STORAGE_KEY = "night-shift.keybindings.v1";

/** Default binding config matching InputMapper defaults. */
export const DEFAULT_KEY_BINDINGS: BindingConfig = {
  intents: {
    interact: ["KeyE"],
    sprint: ["ShiftLeft", "ShiftRight"],
    hide: ["KeyC"],
    cancel: ["Escape"],
  },
  movement: {
    left: ["KeyA", "ArrowLeft"],
    right: ["KeyD", "ArrowRight"],
    forward: ["KeyW", "ArrowUp"],
    backward: ["KeyS", "ArrowDown"],
  },
};

/** Minimal storage contract so key bindings can be tested without a browser. */
export interface KeyBindingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): KeyBindingsStorage | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

function isValidKeyCode(code: unknown): code is string {
  return typeof code === "string" && code.length > 0;
}

function isValidIntentBinding(binding: unknown): binding is string[] {
  return Array.isArray(binding) && binding.every(isValidKeyCode);
}

function isValidMovementBinding(binding: unknown): binding is { left: string[]; right: string[]; forward: string[]; backward: string[] } {
  if (typeof binding !== "object" || binding === null) return false;
  const record = binding as Record<string, unknown>;
  return (
    isValidIntentBinding(record.left) &&
    isValidIntentBinding(record.right) &&
    isValidIntentBinding(record.forward) &&
    isValidIntentBinding(record.backward)
  );
}

/** Coerce arbitrary parsed JSON into a valid BindingConfig. */
export function normalizeKeyBindings(value: unknown): BindingConfig {
  if (typeof value !== "object" || value === null) {
    return { ...DEFAULT_KEY_BINDINGS };
  }

  const record = value as Record<string, unknown>;
  const result: BindingConfig = { ...DEFAULT_KEY_BINDINGS };

  // Normalize intent bindings
  if (record.intents && typeof record.intents === "object" && record.intents !== null) {
    const intents = record.intents as Record<string, unknown>;
    for (const intent of ["interact", "sprint", "hide", "cancel"] as const) {
      if (isValidIntentBinding(intents[intent])) {
        result.intents[intent] = intents[intent] as string[];
      }
    }
  }

  // Normalize movement bindings
  if (record.movement && isValidMovementBinding(record.movement)) {
    result.movement = {
      left: record.movement.left,
      right: record.movement.right,
      forward: record.movement.forward,
      backward: record.movement.backward,
    };
  }

  return result;
}

export function loadKeyBindings(
  storage: KeyBindingsStorage | null = getDefaultStorage(),
): BindingConfig {
  if (!storage) return { ...DEFAULT_KEY_BINDINGS };

  try {
    const raw = storage.getItem(KEY_BINDINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEY_BINDINGS };
    return normalizeKeyBindings(JSON.parse(raw) as unknown);
  } catch {
    // Corrupt or unavailable storage should never block the menu.
    return { ...DEFAULT_KEY_BINDINGS };
  }
}

export function saveKeyBindings(
  config: BindingConfig,
  storage: KeyBindingsStorage | null = getDefaultStorage(),
): void {
  if (!storage) return;

  try {
    storage.setItem(KEY_BINDINGS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Private-mode/quota failures are non-fatal for UI preferences.
  }
}

export function resetKeyBindings(
  storage: KeyBindingsStorage | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(KEY_BINDINGS_STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}