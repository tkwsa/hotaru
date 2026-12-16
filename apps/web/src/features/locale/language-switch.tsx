import { LOCALE_NAMES, type Locale } from "../../i18n/messages.ts";
import { useLocale, useMessages } from "../../stores/locale.ts";

const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];

/** 表示言語の切り替え。押した言語に再読み込みなしで切り替わり、次に開いたときも保たれる */
export function LanguageSwitch() {
  const t = useMessages();
  const locale = useLocale((state) => state.locale);
  const setLocale = useLocale((state) => state.setLocale);
  return (
    <fieldset className="language-switch" aria-label={t.languageSwitch}>
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={option === locale}
          onClick={() => setLocale(option)}
        >
          {LOCALE_NAMES[option]}
        </button>
      ))}
    </fieldset>
  );
}
