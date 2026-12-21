import { useEffect, useRef, useState } from "react";
import { createGameSession } from "../../game/GameSession.ts";
import type { GameSession } from "../../game/GameSession.ts";
import type { Translator } from "../i18n.ts";
import { MenuButton } from "./MenuButton.tsx";

export interface GameCanvasProps {
  t: Translator;
  onSessionReady: (session: GameSession | null) => void;
  onExit: () => void;
  mouseSensitivityX: number;
  mouseSensitivityY: number;
  invertMouseY: boolean;
  brightness: number;
}

/**
 * Owns the WebGL container and the engine session lifetime.
 *
 * The effect has a stable dependency list, so React re-renders (language,
 * pause state) never recreate the renderer. StrictMode's mount/unmount cycle
 * is handled by the idempotent session disposal on cleanup.
 */
export function GameCanvas({ t, onSessionReady, onExit, mouseSensitivityX, mouseSensitivityY, invertMouseY, brightness }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  // Keep the latest callback without making it an effect dependency. If a
  // parent passes an inline callback, React re-renders must not recreate the
  // renderer/session.
  const onSessionReadyRef = useRef(onSessionReady);
  useEffect(() => {
    onSessionReadyRef.current = onSessionReady;
  }, [onSessionReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let session: GameSession | null = null;
    let relock: (() => void) | null = null;
    let cancelled = false;
    setFailed(false);

    void (async () => {
      try {
        const created = await createGameSession(container, {
          mouseSensitivityX: mouseSensitivityX,
          mouseSensitivityY: mouseSensitivityY,
          invertMouseY: invertMouseY,
          brightness: brightness,
        });
        // StrictMode can unmount while Rapier is still initializing.
        if (cancelled) {
          created.dispose();
          return;
        }
        session = created;
        session.start();
        // DEBUG: expose session globally for diagnostics
        if (import.meta.env.DEV) {
          (window as unknown as { __gameSession?: GameSession }).__gameSession = session;
        }
        // Enter pointer lock so mouse look works; the session owns the engine.
        session.requestPointerLock();
        // Browsers require a user gesture and may drop the lock (e.g. Esc), so
        // clicking the playfield re-acquires it without touching engine internals.
        const activeSession = session;
        relock = (): void => {
          if (!activeSession.paused) activeSession.requestPointerLock();
        };
        container.addEventListener("click", relock);
        onSessionReadyRef.current(session);
      } catch (error) {
        if (cancelled) return;
        console.error("NIGHT SHIFT: failed to start the Three.js renderer.");
        console.error("Error type:", typeof error);
        console.error("Error constructor:", error instanceof Error ? error.constructor.name : "unknown");
        console.error("Error:", error);
        if (error instanceof Error) {
          console.error("Error message:", error.message);
          console.error("Error stack:", error.stack);
        } else {
          console.error("Error (non-Error):", JSON.stringify(error));
        }
        // If the level was built but start() failed, don't keep a live context.
        session?.dispose();
        session = null;
        setFailed(true);
        onSessionReadyRef.current(null);
      }
    })();

    return () => {
      cancelled = true;
      if (relock) container.removeEventListener("click", relock);
      onSessionReadyRef.current(null);
      // Clean up debug global
      if (import.meta.env.DEV) {
        const globalWindow = window as unknown as { __gameSession?: GameSession };
        if (globalWindow.__gameSession === session) {
          delete globalWindow.__gameSession;
        }
      }
      try {
        session?.dispose();
      } catch (error) {
        console.error("NIGHT SHIFT: failed to dispose the game session.", error);
      }
      // Defensive guard: never leave an orphan canvas in the container.
      container.querySelectorAll("canvas").forEach((canvas) => canvas.remove());
    };
    // The callback is read through a ref, so it must not re-run this effect.
  }, []);

  return (
    <div className="game-canvas" ref={containerRef}>
      {failed && (
        <div className="runtime-error" role="alert">
          <div className="runtime-error__panel">
            <p className="eyebrow">{t("app.prototype")}</p>
            <h1>{t("error.title")}</h1>
            <p>{t("error.body")}</p>
            <MenuButton variant="primary" onClick={onExit}>
              {t("error.back")}
            </MenuButton>
          </div>
        </div>
      )}
    </div>
  );
}
