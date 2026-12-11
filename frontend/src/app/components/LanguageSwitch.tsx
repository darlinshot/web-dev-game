import type { Language } from "../i18n";

export interface LanguageSwitchProps {
  language: Language;
  onChange: (language: Language) => void;
  label: string;
}

const OPTIONS: ReadonlyArray<{ value: Language; name: string }> = [
  { value: "en", name: "English" },
  { value: "vi", name: "Tiếng Việt" },
];

/** Two-state segmented control shared by the menu, settings and pause menu. */
export function LanguageSwitch({
  language,
  onChange,
  label,
}: LanguageSwitchProps) {
  return (
    <div className="language-switch" role="group" aria-label={label}>
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className="language-switch__option"
          aria-pressed={language === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
