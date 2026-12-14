import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  normalizeSettings,
  saveSettings,
} from "../src/app/settings.ts";

function createStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

test("loadSettings returns defaults for missing, malformed or unavailable storage", () => {
  assert.deepEqual(loadSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings(createStorage()), DEFAULT_SETTINGS);
  assert.deepEqual(
    loadSettings(createStorage({ [SETTINGS_STORAGE_KEY]: "{not-json" })),
    DEFAULT_SETTINGS,
  );
});

test("normalizeSettings clamps volume and falls back to English", () => {
  const normalized = normalizeSettings({
    language: "xx",
    masterVolume: 4,
    musicVolume: -2,
    sfxVolume: "loud",
  });

  assert.deepEqual(normalized, {
    language: "en",
    masterVolume: 1,
    musicVolume: 0,
    sfxVolume: DEFAULT_SETTINGS.sfxVolume,
    mouseSensitivityX: DEFAULT_SETTINGS.mouseSensitivityX,
    mouseSensitivityY: DEFAULT_SETTINGS.mouseSensitivityY,
    invertMouseY: DEFAULT_SETTINGS.invertMouseY,
  });
});

test("saveSettings round-trips through storage", () => {
  const storage = createStorage();
  const settings = {
    language: "vi" as const,
    masterVolume: 0.35,
    musicVolume: 0.2,
    sfxVolume: 0.9,
    mouseSensitivityX: 1.5,
    mouseSensitivityY: 0.8,
    invertMouseY: true,
  };

  saveSettings(settings, storage);
  assert.deepEqual(loadSettings(storage), settings);
});
