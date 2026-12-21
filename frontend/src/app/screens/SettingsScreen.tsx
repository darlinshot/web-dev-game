import { useEffect } from "react";
import type { AppSettings } from "../settings.ts";
import type { Translator } from "../i18n.ts";
import { MenuButton } from "../components/MenuButton.tsx";
import { SettingsForm } from "../components/SettingsForm.tsx";

export interface SettingsScreenProps {
  t: Translator;
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onBack: () => void;
}

/** Full-screen settings route opened from the main menu. */
export function SettingsScreen({
  t,
  settings,
  onChange,
  onBack,
}: SettingsScreenProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.code !== "Escape" || event.repeat) return;
      event.preventDefault();
      onBack();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onBack]);

  return (
    <main className="screen settings-screen">
      <div className="settings-card">
        <header className="settings-header">
          <div>
            <p className="eyebrow">{t("app.brand")}</p>
            <h1 className="settings-title">{t("settings.title")}</h1>
          </div>
          <MenuButton variant="ghost" onClick={onBack}>
            {t("settings.back")}
          </MenuButton>
        </header>

        <SettingsForm t={t} settings={settings} onChange={onChange} />

        <footer className="settings-footer">
          <span>{t("app.prototype")}</span>
          <span>v0.1.0</span>
        </footer>
      </div>
    </main>
  );
}
