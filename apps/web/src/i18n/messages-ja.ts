import { JA_DEMO } from "./demo-messages.ts";
import { JA_FILTER } from "./filter-messages.ts";
import { JA_INCIDENT } from "./incident-messages.ts";
import { JA_KINDS } from "./kind-messages.ts";
import { JA_LOGS } from "./log-messages.ts";
import type { Messages } from "./messages.ts";
import { JA_PLACES } from "./place-messages.ts";
import { JA_SLOW } from "./slow-messages.ts";
import { JA_TIME_BAR } from "./time-bar-messages.ts";
import { JA_TRACE_LIST } from "./trace-list-messages.ts";
import { JA_TRAFFIC } from "./traffic-messages.ts";
import { JA_TRENDS } from "./trend-messages.ts";

/** 日本語 */
export const JA_MESSAGES: Messages = {
  sourceStatus: {
    demo: "ダミーの通信イベントを表示中",
    connecting: "サーバーに接続中…",
    open: "サーバーから受信中",
    reconnecting: "サーバーとの接続が切れた。再接続中…",
  },
  drawnPart(percent) {
    return `混雑中: 光の玉は約 ${percent}%、件数は全件`;
  },
  hint: "ホイールでズーム / ドラッグで移動 / クリックで詳細",
  touchHint: "2 本指でズーム / ドラッグで移動 / タップで詳細",
  languageSwitch: "言語",
  canvas: {
    arranging: "配置を計算中…",
    failed: "グラフを配置できなかった。ページを読み込み直すと直ることがある",
    initError(message) {
      return `描画を初期化できなかった: ${message}`;
    },
    renderStats(fps, particles) {
      return `${fps} fps / 光の玉 ${particles.toLocaleString("ja")}`;
    },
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
    errorCount(count) {
      return `${count.toLocaleString("ja")} 件`;
    },
  },
  demo: JA_DEMO,
  filter: JA_FILTER,
  incident: JA_INCIDENT,
  logs: JA_LOGS,
  places: JA_PLACES,
  kinds: JA_KINDS,
  slow: JA_SLOW,
  timeBar: JA_TIME_BAR,
  traffic: JA_TRAFFIC,
  trends: JA_TRENDS,
  traces: {
    label: "トレース",
    list: JA_TRACE_LIST,
    empty: "該当するトレースがない",
    back: "← 戻る",
    failed: "失敗",
    replay: "再生",
    stopReplay: "止める",
    replaying(seconds) {
      return `${seconds} 秒に合わせて再生中`;
    },
    search: { service: "サービス名かトレース ID で探す", host: "ホスト名かトレース ID で探す" },
    notInHistory: "その名前も、履歴のトレースもない",
    searching: "履歴を検索中…",
    searchFailed: "履歴を検索できなかった",
    callCount(count) {
      return `通信 ${count.toLocaleString("ja")} 件`;
    },
    atLeast(calls) {
      return `${calls}以上`;
    },
    backfill: {
      loading: "履歴を確認中…",
      merged: "",
      partial: "履歴に残っていない通信がある。ほかにも欠けているかもしれない",
      failed: "履歴を確認できなかった。欠けている通信があるかもしれない",
    },
    omitted(count) {
      return `ほか ${count.toLocaleString("ja")} 件は省略`;
    },
  },
};
