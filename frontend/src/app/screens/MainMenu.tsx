import { useCallback, useEffect, useRef, useState } from "react";
import type { Language, Translator } from "../i18n";
import { LanguageSwitch } from "../components/LanguageSwitch";
import { menuAudio } from "../audio/menuAudio";

export interface MainMenuProps {
  t: Translator;
  language: Language;
  onLanguageChange: (language: Language) => void;
  onPlay: () => void;
  onSettings: () => void;
}

// M1.7.1 V2 cinematic loop (verified). V1 preserved at /assets/video/main-menu-loop.webm.
const MENU_VIDEO_SRC = "/assets/video/main-menu-loop-v2.webm";
const MENU_POSTER_SRC = "/assets/images/main-menu-background.png";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Main menu: PS1 survival-horror title screen (reference-accurate M1.7.2 redesign). */
export function MainMenu({
  t,
  language,
  onLanguageChange,
  onPlay,
  onSettings,
}: MainMenuProps) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(prefersReducedMotion);
  const [controlsOpen, setControlsOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handlePlay = useCallback((): void => {
    menuAudio.playSelect();
    onPlay();
  }, [onPlay]);

  const handleSettings = useCallback((): void => {
    menuAudio.playSelect();
    onSettings();
  }, [onSettings]);

  const handleControls = useCallback((): void => {
    menuAudio.playSelect();
    setControlsOpen(true);
  }, []);

  const closeControls = useCallback((): void => {
    menuAudio.playSelect();
    setControlsOpen(false);
  }, []);

  const handleLanguage = useCallback((language: Language): void => {
    menuAudio.playSelect();
    onLanguageChange(language);
  }, [onLanguageChange]);

  const handleHover = useCallback((): void => {
    menuAudio.playHover();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (): void => setReduceMotion(media.matches);
    onChange();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    }
    media.addListener(onChange);
    return () => media.removeListener(onChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (reduceMotion || videoFailed) {
      video.pause();
      return;
    }
    const p = video.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => setVideoFailed(true));
    }
  }, [reduceMotion, videoFailed]);

  useEffect(() => {
    if (!controlsOpen) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        setControlsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [controlsOpen]);

  return (
    <main className={`screen menu-screen${reduceMotion ? " is-reduced-motion" : ""}`}>
      <div className="menu-background" aria-hidden="true">
        <video
          ref={videoRef}
          className={`menu-background__video${videoFailed ? " is-failed" : ""}`}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={MENU_POSTER_SRC}
          onError={() => setVideoFailed(true)}
        >
          <source src={MENU_VIDEO_SRC} type="video/webm" />
        </video>
        <div className="menu-background__grade" />
        <div className="menu-background__vignette" />
        <div className="menu-background__noise" />
        <div className="menu-background__scanlines" />
        <div className="menu-background__distort" />
      </div>

      <div className="menu-frame">
        <div className="menu-main">
          <h1 className="menu-title" aria-label="Night Shift: Last Stop">
            <span className="menu-title__night" data-text="NIGHT SHIFT">
              <span className="menu-title__night-shadow" aria-hidden="true">NIGHT SHIFT</span>
              <span className="menu-title__night-main">NIGHT SHIFT</span>
              <span className="menu-title__night-rgb menu-title__night-rgb--r" aria-hidden="true">NIGHT SHIFT</span>
              <span className="menu-title__night-rgb menu-title__night-rgb--b" aria-hidden="true">NIGHT SHIFT</span>
              <span className="menu-title__night-glitch" aria-hidden="true">
                <span className="menu-title__night-main">NIGHT SHIFT</span>
              </span>
            </span>
            <span className="menu-title__stop">
              <span className="menu-title__stop-text" data-text="LAST STOP">
                LAST STOP
              </span>
            </span>
          </h1>

          <nav className="menu-actions" aria-label="Main menu">
            <button type="button" className="menu-option menu-option--primary" onClick={handlePlay} onMouseEnter={handleHover} onFocus={handleHover}>
              <span className="menu-option__marker" aria-hidden="true">▶</span>
              <span className="menu-option__label">{t("menu.play")}</span>
            </button>
            <button type="button" className="menu-option" onClick={handleControls} onMouseEnter={handleHover} onFocus={handleHover}>
              <span className="menu-option__label">{t("menu.controls")}</span>
            </button>
            <button type="button" className="menu-option" onClick={handleSettings} onMouseEnter={handleHover} onFocus={handleHover}>
              <span className="menu-option__label">{t("menu.settings")}</span>
            </button>
          </nav>

          <div className="menu-language">
            <span className="menu-language__label">{t("menu.language")}</span>
            <LanguageSwitch
              language={language}
              label={t("menu.language")}
              onChange={handleLanguage}
            />
          </div>
        </div>
      </div>

      {controlsOpen && (
        <div className="menu-controls-overlay" role="dialog" aria-modal="true" aria-label={t("menu.controlsTitle")}>
          <div className="menu-controls-panel">
            <div className="menu-controls-panel__head">
              <p className="menu-controls-panel__eyebrow">NIGHT SHIFT</p>
              <h2 className="menu-controls-panel__title">{t("menu.controlsTitle")}</h2>
            </div>
            <ul className="menu-controls-list">
              <li className="menu-controls-list__item"><span className="menu-controls-list__key">WASD / ↑↓←→</span><span className="menu-controls-list__desc">{t("menu.controlsMove").split(" — ").pop()}</span></li>
              <li className="menu-controls-list__item"><span className="menu-controls-list__key">MOUSE</span><span className="menu-controls-list__desc">{t("menu.controlsLook").split(" — ").pop()}</span></li>
              <li className="menu-controls-list__item"><span className="menu-controls-list__key">E</span><span className="menu-controls-list__desc">{t("menu.controlsInteract").split(" — ").pop()}</span></li>
              <li className="menu-controls-list__item"><span className="menu-controls-list__key">SHIFT</span><span className="menu-controls-list__desc">{t("menu.controlsSprint").split(" — ").pop()}</span></li>
              <li className="menu-controls-list__item"><span className="menu-controls-list__key">ESC</span><span className="menu-controls-list__desc">{t("menu.controlsPause").split(" — ").pop()}</span></li>
            </ul>
            <button type="button" className="menu-option menu-controls-close" onClick={closeControls} onMouseEnter={handleHover} onFocus={handleHover}>
              <span className="menu-option__marker" aria-hidden="true">▶</span>
              <span className="menu-option__label">{t("menu.controlsClose")}</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
