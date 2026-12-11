import { useCallback, useEffect, useMemo, useState } from "react";
import { createTranslator } from "./i18n";
import { loadSettings, saveSettings } from "./settings";
import type { AppSettings } from "./settings";
import { MainMenu } from "./screens/MainMenu";
import { SettingsScreen } from "./screens/SettingsScreen";
import { GameScreen } from "./screens/GameScreen";

type Screen = "menu" | "settings" | "game";

/**
 * Application shell.
 *
 * React owns navigation and menu state; the Three.js runtime lives behind the
 * GameSession boundary and is only mounted by the game screen.
 */
export function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const t = useMemo(
    () => createTranslator(settings.language),
    [settings.language],
  );

  useEffect(() => {
    document.documentElement.lang = settings.language;
    saveSettings(settings);
  }, [settings]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>): void => {
      setSettings((current) => ({ ...current, ...patch }));
    },
    [],
  );

  const openSettings = useCallback((): void => {
    setScreen("settings");
  }, []);

  const backToMenu = useCallback((): void => {
    setScreen("menu");
  }, []);

  const startGame = useCallback((): void => {
    setScreen("game");
  }, []);

  return (
    <div className="app-root">
      {screen === "menu" && (
        <MainMenu
          t={t}
          language={settings.language}
          onLanguageChange={(language) => updateSettings({ language })}
          onPlay={startGame}
          onSettings={openSettings}
        />
      )}

      {screen === "settings" && (
        <SettingsScreen
          t={t}
          settings={settings}
          onChange={updateSettings}
          onBack={backToMenu}
        />
      )}

      {screen === "game" && (
        <GameScreen
          t={t}
          settings={settings}
          onSettingsChange={updateSettings}
          onExit={backToMenu}
        />
      )}
    </div>
  );
}
