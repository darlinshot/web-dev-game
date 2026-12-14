import type { Language } from "./i18n";

export interface AppSettings {
  language: Language;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  /** Mouse horizontal sensitivity multiplier (default: 1). */
  mouseSensitivityX: number;
  /** Mouse vertical sensitivity multiplier (default: 1). */
  mouseSensitivityY: number;
  /** Invert vertical mouse look (default: false). */
  invertMouseY: boolean;
}

/** Minimal storage contract so settings can be tested without a browser. */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SETTINGS_STORAGE_KEY = "night-shift.settings.v1";

export const DEFAULT_SETTINGS: AppSettings = {
  language: "en",
  masterVolume: 0.8,
  musicVolume: 0.5,
  sfxVolume: 0.8,
  mouseSensitivityX: 1,
  mouseSensitivityY: 1,
  invertMouseY: false,
};

function getDefaultStorage(): SettingsStorage | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

function normalizeLanguage(value: unknown): Language {
  return value === "vi" ? "vi" : "en";
}

function normalizeVolume(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function normalizeSensitivity(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(10, Math.max(0.1, value));
}

function normalizeBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value !== "boolean") return fallback;
  return value;
}

/** Coerce arbitrary parsed JSON into a valid settings object. */
export function normalizeSettings(value: unknown): AppSettings {
  if (typeof value !== "object" || value === null) {
    return { ...DEFAULT_SETTINGS };
  }

  const record = value as Record<string, unknown>;
  return {
    language: normalizeLanguage(record.language),
    masterVolume: normalizeVolume(
      record.masterVolume,
      DEFAULT_SETTINGS.masterVolume,
    ),
    musicVolume: normalizeVolume(
      record.musicVolume,
      DEFAULT_SETTINGS.musicVolume,
    ),
    sfxVolume: normalizeVolume(record.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    mouseSensitivityX: normalizeSensitivity(
      record.mouseSensitivityX,
      DEFAULT_SETTINGS.mouseSensitivityX,
    ),
    mouseSensitivityY: normalizeSensitivity(
      record.mouseSensitivityY,
      DEFAULT_SETTINGS.mouseSensitivityY,
    ),
    invertMouseY: normalizeBoolean(
      record.invertMouseY,
      DEFAULT_SETTINGS.invertMouseY,
    ),
  };
}

export function loadSettings(
  storage: SettingsStorage | null = getDefaultStorage(),
): AppSettings {
  if (!storage) return { ...DEFAULT_SETTINGS };

  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(raw) as unknown);
  } catch {
    // Corrupt or unavailable storage should never block the menu.
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(
  settings: AppSettings,
  storage: SettingsStorage | null = getDefaultStorage(),
): void {
  if (!storage) return;

  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private-mode/quota failures are non-fatal for UI preferences.
  }
}
