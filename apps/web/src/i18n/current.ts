import { type Locale, MESSAGES, type Messages, resolveLocale } from "./messages.ts";

/** このページの表示言語。読み込み時に 1 回だけ決め、ブラウザの言語設定を変えたら再読み込みで反映する */
export const LOCALE: Locale = resolveLocale(navigator.languages);

export const T: Messages = MESSAGES[LOCALE];
