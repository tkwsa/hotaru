import { create } from "zustand";
import {
  DEFAULT_LOCALE,
  isLocale,
  type Locale,
  MESSAGES,
  type Messages,
} from "../i18n/messages.ts";

const STORAGE_KEY = "hotaru.locale";

type LocaleState = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

/**
 * UI の表示言語。ブラウザの言語設定は見ず、既定は英語。画面の切り替えで選んだ言語は
 * localStorage に残し、次に開いたときも使う。
 */
export const useLocale = create<LocaleState>()(function initLocale(set) {
  return {
    locale: readStoredLocale(),
    setLocale(locale) {
      writeStoredLocale(locale);
      set({ locale });
    },
  };
});

export function selectLocale(state: LocaleState): Locale {
  return state.locale;
}

export function selectSetLocale(state: LocaleState): (locale: Locale) => void {
  return state.setLocale;
}

/** 表示中の言語の文言 */
export function useMessages(): Messages {
  return MESSAGES[useLocale(selectLocale)];
}

// localStorage はプライベートモードや埋め込み先の設定で使えないことがある。そのときは保存せず既定に戻す
function readStoredLocale(): Locale {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
    return isLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

function writeStoredLocale(locale: Locale): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, locale);
  } catch {
    // 保存できなくても、このページの中では切り替わる
  }
}
