import type { ChangeEvent } from "react";
import type { AppSettings } from "../settings";
import type { Translator } from "../i18n";
import { LanguageSwitch } from "./LanguageSwitch";

export interface SettingsFormProps {
  t: Translator;
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

interface VolumeSliderProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}

function VolumeSlider({ id, label, value, onChange }: VolumeSliderProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onChange(Number(event.target.value));
  };

  return (
    <div className="volume-row">
      <div className="volume-row__head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{Math.round(value * 100)}%</output>
      </div>
      <input
        id={id}
        className="volume-row__input"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={handleChange}
      />
    </div>
  );
}

/** Reusable settings body for both the full screen and the pause overlay. */
export function SettingsForm({ t, settings, onChange }: SettingsFormProps) {
  return (
    <div className="settings-form">
      <section className="settings-group">
        <div className="settings-group__head">
          <h2>{t("settings.language")}</h2>
          <p>{t("settings.languageHint")}</p>
        </div>
        <LanguageSwitch
          language={settings.language}
          label={t("settings.language")}
          onChange={(language) => onChange({ language })}
        />
      </section>

      <section className="settings-group">
        <div className="settings-group__head">
          <h2>{t("settings.audio")}</h2>
          <p>{t("settings.audioHint")}</p>
        </div>
        <div className="volume-list">
          <VolumeSlider
            id="settings-master"
            label={t("settings.master")}
            value={settings.masterVolume}
            onChange={(masterVolume) => onChange({ masterVolume })}
          />
          <VolumeSlider
            id="settings-music"
            label={t("settings.music")}
            value={settings.musicVolume}
            onChange={(musicVolume) => onChange({ musicVolume })}
          />
          <VolumeSlider
            id="settings-sfx"
            label={t("settings.effects")}
            value={settings.sfxVolume}
            onChange={(sfxVolume) => onChange({ sfxVolume })}
          />
        </div>
        <p className="settings-note">{t("settings.uiOnly")}</p>
      </section>
    </div>
  );
}
