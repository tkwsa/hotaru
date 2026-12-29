import type { Locale } from "../../i18n/messages.ts";

const HALF_DAY_MS = 12 * 60 * 60 * 1000;

/** 帯の時刻。帯が半日より長いと同じ時刻が紛らわしいので、日付も付ける */
export function formatClock(time: number, spanMs: number, locale: Locale): string {
  const date = new Date(time);
  if (spanMs <= HALF_DAY_MS) {
    return date.toLocaleTimeString(locale);
  }
  return date.toLocaleString(locale, {
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
