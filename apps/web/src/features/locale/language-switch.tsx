import { LOCALE_NAMES, type Locale } from "../../i18n/messages.ts";
import { selectLocale, selectSetLocale, useLocale, useMessages } from "../../stores/locale.ts";

const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];

/** 表示言語の切り替え。押した言語に再読み込みなしで切り替わり、次に開いたときも保たれる */
export function LanguageSwitch() {
  const t = useMessages();
  const locale = useLocale(selectLocale);
  const setLocale = useLocale(selectSetLocale);
  return (
    <fieldset className="language-switch" aria-label={t.languageSwitch}>
      {LOCALES.map(function renderOption(option) {
        return (
          <button
            key={option}
            type="button"
            lang={option}
            aria-pressed={option === locale}
            onClick={function choose() {
              setLocale(option);
            }}
          >
            {LOCALE_NAMES[option]}
          </button>
        );
      })}
    </fieldset>
  );
}
