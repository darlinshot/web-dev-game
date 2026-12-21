import { useCallback, useEffect, useMemo, useState } from "react";
import { createTranslator } from "./i18n.ts";
import { loadSettings, saveSettings } from "./settings.ts";
import type { AppSettings } from "./settings.ts";
import { MainMenu } from "./screens/MainMenu.tsx";
import { SettingsScreen } from "./screens/SettingsScreen.tsx";
import { GameScreen } from "./screens/GameScreen.tsx";
import { menuAudio } from "./audio/menuAudio.ts";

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

  useEffect(() => {
    menuAudio.setSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (screen === "game") menuAudio.deactivate();
    else menuAudio.activate();
  }, [screen]);

  useEffect(() => {
    const onPageHide = (): void => menuAudio.dispose();
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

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
    menuAudio.activate();
    setScreen("menu");
  }, []);

  const startGame = useCallback((): void => {
    menuAudio.playStart();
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
