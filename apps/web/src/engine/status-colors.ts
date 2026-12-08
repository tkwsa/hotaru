import type { CommunicationStatus } from "../model/communication-event.ts";

/** 通信ステータスごとの光の色。描画と凡例の両方がここを参照する。 */
export const STATUS_COLORS: Record<CommunicationStatus, string> = {
  ok: "#7dd3fc",
  error: "#ff4d4d",
};
