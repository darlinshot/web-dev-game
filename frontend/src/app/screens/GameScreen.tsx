import { useCallback, useEffect, useRef, useState } from "react";
import type { GameSession } from "../../game/GameSession.ts";
import type { ObjectiveSnapshot } from "../../game/objectives/objectiveTracker.ts";
import type { Translator } from "../i18n.ts";
import type { AppSettings } from "../settings.ts";
import { GameCanvas } from "../components/GameCanvas.tsx";
import { MenuButton } from "../components/MenuButton.tsx";
import { SettingsForm } from "../components/SettingsForm.tsx";

type PauseView = "none" | "pause" | "settings";

export interface GameScreenProps {
  t: Translator;
  settings: AppSettings;
  onSettingsChange: (patch: Partial<AppSettings>) => void;
  onExit: () => void;
}

/** Game screen: canvas, placeholder HUD and pause/settings overlays. */
export function GameScreen({
  t,
  settings,
  onSettingsChange,
  onExit,
}: GameScreenProps) {
  const sessionRef = useRef<GameSession | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<PauseView>("none");
  const [interactionHint, setInteractionHint] = useState<string | null>(null);
  const [objectiveSnapshot, setObjectiveSnapshot] = useState<ObjectiveSnapshot | null>(null);

  const handleSessionReady = useCallback((session: GameSession | null): void => {
    sessionRef.current = session;
    setReady(session !== null);
    if (session) {
      session.setInteractionHintCallback(setInteractionHint);
      session.setObjectiveCallback(setObjectiveSnapshot);
      session.setBrightness(settings.brightness);
    }
  }, []);

  const pauseGame = useCallback((): void => {
    if (!sessionRef.current) return;
    sessionRef.current.pause();
    setView("pause");
  }, []);

  const resumeGame = useCallback((): void => {
    sessionRef.current?.resume();
    setView("none");
  }, []);

  const openSettings = useCallback((): void => {
    setView("settings");
  }, []);

  const backToPause = useCallback((): void => {
    setView("pause");
  }, []);

  const exitToMenu = useCallback((): void => {
    setView("none");
    onExit();
  }, [onExit]);

  // Apply brightness changes to the running session immediately.
  useEffect(() => {
    sessionRef.current?.setBrightness(settings.brightness);
  }, [settings.brightness]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.code !== "Escape" || event.repeat) return;
      event.preventDefault();

      setView((current) => {
        if (current === "none") {
          if (!sessionRef.current) return current;
          sessionRef.current.pause();
          return "pause";
        }
        if (current === "pause") {
          sessionRef.current?.resume();
          return "none";
        }
        // Settings opened from the pause menu returns to the pause menu.
        return "pause";
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <section className="game-screen">
      <GameCanvas
        t={t}
        onSessionReady={handleSessionReady}
        onExit={exitToMenu}
        mouseSensitivityX={settings.mouseSensitivityX}
        mouseSensitivityY={settings.mouseSensitivityY}
        invertMouseY={settings.invertMouseY}
        brightness={settings.brightness}
      />

      <div className="hud" aria-hidden={view !== "none"}>
        {view === "none" && (
          <div className="crosshair" aria-hidden="true" />
        )}
        <div className="hud__top">
          <div className="hud__night">
            <span className="hud__signal" aria-hidden="true" />
            {t("game.night")}
          </div>
          <button
            type="button"
            className="hud__pause"
            onClick={pauseGame}
            disabled={!ready || view !== "none"}
          >
            {t("game.pause")}
          </button>
        </div>

        <div className="hud__objective">
          <span className="hud__label">{t("game.objectiveLabel")}</span>
          {objectiveSnapshot ? (
            <>
              <p className="hud__objective-title">{objectiveSnapshot.currentTitle}</p>
              {objectiveSnapshot.currentDetail && (
                <p className="hud__objective-detail">{objectiveSnapshot.currentDetail}</p>
              )}
              {!objectiveSnapshot.allComplete && (
                <div className="hud__objective-progress">
                  <span>{t("game.objectiveProgress")} {objectiveSnapshot.currentProgress} / {objectiveSnapshot.currentRequired}</span>
                  <span className="hud__objective-completed">{t("game.objectiveCompleted")} {objectiveSnapshot.completedCount} / {objectiveSnapshot.totalCount}</span>
                </div>
              )}
              {objectiveSnapshot.allComplete && (
                <p className="hud__objective-all-complete">{t("game.objectiveAllComplete")}</p>
              )}
            </>
          ) : (
            <p>{t("game.objective")}</p>
          )}
        </div>

        {interactionHint && (
          <div className="hud__interaction" role="status" aria-live="polite">
            <span className="hud__interaction-key">{t("game.interact")}</span>
            <span className="hud__interaction-desc">{interactionHint}</span>
          </div>
        )}

        <div className="hud__foot">
          <span>{t("game.controls")}</span>
          <span>{t("game.engineDemo")}</span>
        </div>
      </div>

      {view !== "none" && (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby={view === "pause" ? "pause-title" : "pause-settings-title"}
        >
          <div
            className={
              view === "settings"
                ? "pause-panel pause-panel--settings"
                : "pause-panel"
            }
          >
            {view === "pause" ? (
              <>
                <p className="eyebrow">{t("pause.eyebrow")}</p>
                <h1 id="pause-title" className="pause-title">
                  {t("pause.title")}
                </h1>
                <p className="pause-subtitle">{t("pause.subtitle")}</p>

                <div className="button-stack">
                  <MenuButton variant="primary" block autoFocus onClick={resumeGame}>
                    {t("pause.resume")}
                  </MenuButton>
                  <MenuButton block onClick={openSettings}>
                    {t("pause.settings")}
                  </MenuButton>
                  <MenuButton variant="ghost" block onClick={exitToMenu}>
                    {t("pause.menu")}
                  </MenuButton>
                </div>

                <p className="pause-hint">{t("pause.hint")}</p>
              </>
            ) : (
              <>
                <div className="panel-head">
                  <div>
                    <p className="eyebrow">{t("pause.title")}</p>
                    <h1 id="pause-settings-title" className="pause-title pause-title--small">
                      {t("settings.title")}
                    </h1>
                  </div>
                  <MenuButton variant="ghost" onClick={backToPause}>
                    {t("settings.back")}
                  </MenuButton>
                </div>

                <SettingsForm
                  t={t}
                  settings={settings}
                  onChange={onSettingsChange}
                />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
