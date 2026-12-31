import type { CommunicationStatus } from "../model/communication-event.ts";
import { themeColor } from "./theme.ts";

/** 通信ステータスごとの光の色。描画と凡例の両方がここを参照する。 */
export const STATUS_COLORS: Record<CommunicationStatus, string> = {
  // 正常は抹茶色（蛍の光）、エラーは紅色
  ok: themeColor("success"),
  error: themeColor("error"),
};

/** 普段より遅い経路と、その呼び出し先 */
export const SLOW_COLOR = themeColor("warning");

/** 選択中のノード・経路の強調色。ノード枠と接続線で揃える。 */
export const SELECTION_COLOR = themeColor("accent");
