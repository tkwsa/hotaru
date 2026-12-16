import type { SourceStatus } from "../model/communication-source.ts";

/** UI の表示言語。既定は英語 */
export type Locale = "en" | "ja";

/**
 * 画面に出る文言。言語ごとに 1 つずつ持ち、型で同じ形を強制するので、片方だけに文言を足すと typecheck で落ちる。
 * 件数を含む文言は数値で受け取り、その言語の書式と単数・複数で組み立てる。
 */
export type Messages = {
  sourceStatus: Record<SourceStatus, string>;
  hint: string;
  canvas: {
    initError: (message: string) => string;
    renderStats: (fps: number, particles: number) => string;
    fitToView: string;
  };
  detail: {
    label: string;
    close: string;
    incoming: string;
    outgoing: string;
    callers: string;
    callees: string;
    noTraffic: string;
    protocol: string;
    lastOperation: string;
    count: string;
    errorRate: string;
    errorCount: (count: number) => string;
    averageLatency: string;
    maxLatency: string;
  };
};

const EN: Messages = {
  sourceStatus: {
    demo: "Showing simulated traffic",
    connecting: "Connecting to the server…",
    open: "Receiving from the server",
    reconnecting: "Lost the connection to the server. Reconnecting…",
  },
  hint: "Scroll to zoom / drag to move / click for details",
  canvas: {
    initError: (message) => `Could not initialize the renderer: ${message}`,
    renderStats: (fps, particles) =>
      `${fps} fps / ${particles.toLocaleString("en")} ${particles === 1 ? "particle" : "particles"}`,
    fitToView: "Fit to view",
  },
  detail: {
    label: "Communication details",
    close: "Close",
    incoming: "Incoming",
    outgoing: "Outgoing",
    callers: "Callers",
    callees: "Callees",
    noTraffic: "No traffic yet",
    protocol: "Protocol",
    lastOperation: "Last operation",
    count: "Calls",
    errorRate: "Error rate",
    errorCount: (count) => `${count.toLocaleString("en")} ${count === 1 ? "error" : "errors"}`,
    averageLatency: "Average latency",
    maxLatency: "Max latency",
  },
};

const JA: Messages = {
  sourceStatus: {
    demo: "ダミーの通信イベントを表示中",
    connecting: "サーバーに接続中…",
    open: "サーバーから受信中",
    reconnecting: "サーバーとの接続が切れた。再接続中…",
  },
  hint: "ホイールでズーム / ドラッグで移動 / クリックで詳細",
  canvas: {
    initError: (message) => `描画を初期化できなかった: ${message}`,
    renderStats: (fps, particles) => `${fps} fps / 光の玉 ${particles.toLocaleString("ja")}`,
    fitToView: "全体を表示",
  },
  detail: {
    label: "通信の詳細",
    close: "閉じる",
    incoming: "受信",
    outgoing: "送信",
    callers: "呼び出し元",
    callees: "呼び出し先",
    noTraffic: "まだ通信がない",
    protocol: "プロトコル",
    lastOperation: "直近の操作",
    count: "件数",
    errorRate: "エラー率",
    errorCount: (count) => `${count.toLocaleString("ja")} 件`,
    averageLatency: "平均レイテンシ",
    maxLatency: "最大レイテンシ",
  },
};

export const MESSAGES: Record<Locale, Messages> = { en: EN, ja: JA };

/**
 * ブラウザの優先言語（`navigator.languages` の順）から表示言語を決める。
 * 最初に対応言語に当たったものを使い、どれにも当たらなければ英語。
 */
export function resolveLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const primary = language.toLowerCase().split("-")[0];
    if (primary === "ja" || primary === "en") return primary;
  }
  return "en";
}
