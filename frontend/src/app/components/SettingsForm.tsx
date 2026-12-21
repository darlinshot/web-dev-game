import type { ChangeEvent } from "react";
import type { AppSettings } from "../settings.ts";
import type { Translator } from "../i18n.ts";
import { menuAudio } from "../audio/menuAudio.ts";
import { LanguageSwitch } from "./LanguageSwitch.tsx";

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

interface BrightnessSliderProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  onReset: () => void;
  t: Translator;
}

function BrightnessSlider({ id, label, value, onChange, onReset, t }: BrightnessSliderProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onChange(Number(event.target.value));
  };

  return (
    <div className="volume-row brightness-row">
      <div className="volume-row__head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{Math.round(value * 100)}%</output>
      </div>
      <input
        id={id}
        className="volume-row__input"
        type="range"
        min={0.5}
        max={1.5}
        step={0.05}
        value={value}
        onChange={handleChange}
      />
      <button
        type="button"
        className="brightness-reset"
        onClick={onReset}
        aria-label={t("settings.resetBrightness")}
      >
        {t("settings.resetBrightness")}
      </button>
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
            id="settings-ambience"
            label={t("settings.ambience")}
            value={settings.ambienceVolume}
            onChange={(ambienceVolume) => onChange({ ambienceVolume })}
          />
          <VolumeSlider
            id="settings-sfx"
            label={t("settings.effects")}
            value={settings.sfxVolume}
            onChange={(sfxVolume) => onChange({ sfxVolume })}
          />
        </div>
        <button
          type="button"
          id="settings-mute"
          className="settings-toggle"
          aria-pressed={settings.muted}
          onMouseEnter={() => menuAudio.playHover()}
          onClick={() => {
            menuAudio.playSelect();
            onChange({ muted: !settings.muted });
          }}
        >
          <span>{t("settings.mute")}</span>
          <span className="settings-toggle__state">
            {settings.muted ? t("settings.muted") : t("settings.unmuted")}
          </span>
        </button>
        <p className="settings-note">{t("settings.uiOnly")}</p>
      </section>

      <section className="settings-group">
        <div className="settings-group__head">
          <h2>{t("settings.brightness")}</h2>
          <p>{t("settings.brightnessHint")}</p>
        </div>
        <BrightnessSlider
          id="settings-brightness"
          label={t("settings.brightness")}
          value={settings.brightness}
          onChange={(brightness) => onChange({ brightness })}
          onReset={() => onChange({ brightness: 1.0 })}
          t={t}
        />
      </section>
    </div>
  );
}
