import type { Language, Translator } from "../i18n";
import { LanguageSwitch } from "../components/LanguageSwitch";
import { MenuButton } from "../components/MenuButton";

export interface MainMenuProps {
  t: Translator;
  language: Language;
  onLanguageChange: (language: Language) => void;
  onPlay: () => void;
  onSettings: () => void;
}

/** Main menu: title, primary actions and language selection. */
export function MainMenu({
  t,
  language,
  onLanguageChange,
  onPlay,
  onSettings,
}: MainMenuProps) {
  return (
    <main className="screen menu-screen">
      <div className="menu-frame">
        <header className="menu-top">
          <span className="brand-mark">{t("app.brand")}</span>
          <span className="status-pill">
            <span className="status-pill__dot" aria-hidden="true" />
            {t("app.prototype")}
          </span>
        </header>

        <div className="menu-main">
          <p className="eyebrow">{t("menu.eyebrow")}</p>
          <h1 className="menu-title">
            <span className="menu-title__night">NIGHT SHIFT</span>
            <span className="menu-title__stop">LAST STOP</span>
          </h1>
          <p className="menu-subtitle">{t("menu.subtitle")}</p>

          <div className="menu-actions">
            <MenuButton variant="primary" block onClick={onPlay}>
              {t("menu.play")}
            </MenuButton>
            <MenuButton block onClick={onSettings}>
              {t("menu.settings")}
            </MenuButton>
          </div>

          <div className="menu-language">
            <span className="field-label">{t("menu.language")}</span>
            <LanguageSwitch
              language={language}
              label={t("menu.language")}
              onChange={onLanguageChange}
            />
          </div>
        </div>

        <footer className="menu-footer">
          <span>{t("menu.footer")}</span>
          <span className="menu-footer__version">v0.1.0</span>
        </footer>
      </div>
    </main>
  );
}
