import { WANOIRO_HEX, WANOIRO_THEMES, type WanoiroThemeToken } from "wanoiro";

/**
 * 配色は wanoiro のテーマ Sumi（漆黒に朱と水色）。CSS は `data-wanoiro-theme` の CSS 変数を、
 * PixiJS の描画はここで hex に解決した色を使い、両方を同じテーマにそろえる。
 */
export const THEME_ID = "sumi";

const theme = WANOIRO_THEMES.find(function isSelected(candidate) {
  return candidate.id === THEME_ID;
});
if (theme === undefined) {
  throw new Error(`wanoiro theme ${THEME_ID} is missing`);
}
const colors: Readonly<Record<WanoiroThemeToken, keyof typeof WANOIRO_HEX>> = theme.colors;

/** テーマのトークンの色（`#rrggbb`） */
export function themeColor(token: WanoiroThemeToken): string {
  return WANOIRO_HEX[colors[token]];
}
