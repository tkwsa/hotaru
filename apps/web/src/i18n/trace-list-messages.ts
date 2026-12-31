import type { Selection } from "../model/selection.ts";

/** トレースの一覧の文言。失敗がトレース全体のものか、選んだもの自身のものかを区別する */
export type TraceListMessages = {
  recent: string;
  /** トレースのどこかに失敗があれば残す絞り込み */
  withErrors: string;
  errorCount: (count: number) => string;
  ownErrorCount: (kind: Selection["kind"], count: number) => string;
  /** 期間の選択欄 */
  period: string;
  allTime: string;
  lastMinutes: (minutes: number) => string;
  more: string;
  /** 一覧の終わりに出す。これより前のトレースは、無かったのではなく記録に無い */
  recordedFrom: (time: string) => string;
  /** まだ続きがあるのに、出せる上限に達した */
  tooMany: (limit: number) => string;
  failed: string;
  /** 一覧にはあったのに、開く前に履歴から消えた */
  gone: string;
  /** サーバーが履歴を残さない設定で、ブラウザに届いた分だけを出している */
  noHistory: string;
};

const EN_PLACES = {
  node: "received by this service",
  edge: "on this route",
  host: "received by this host",
};
const JA_PLACES = {
  node: "このサービスの受信",
  edge: "この経路",
  host: "このホストの受信",
};

export const EN_TRACE_LIST: TraceListMessages = {
  recent: "Recent traces",
  withErrors: "With errors anywhere",
  errorCount(count) {
    const unit = count === 1 ? "error" : "errors";
    return `${count.toLocaleString("en")} ${unit} in the trace`;
  },
  ownErrorCount(kind, count) {
    return `${count.toLocaleString("en")} ${EN_PLACES[kind]}`;
  },
  period: "Period",
  allTime: "All recorded",
  lastMinutes(minutes) {
    return `Last ${minutes} min`;
  },
  more: "Show more",
  recordedFrom(time) {
    return `Recorded since ${time}`;
  },
  tooMany(limit) {
    return `Only the latest ${limit} are listed. Narrow the period to see others`;
  },
  failed: "Could not read the traces",
  gone: "This trace is no longer in the history",
  noHistory: "The server keeps no history, so only calls drawn here are listed",
};

export const JA_TRACE_LIST: TraceListMessages = {
  recent: "最近のトレース",
  withErrors: "どこかで失敗したもの",
  errorCount(count) {
    return `失敗: トレース全体 ${count.toLocaleString("ja")} 件`;
  },
  ownErrorCount(kind, count) {
    return `${JA_PLACES[kind]} ${count.toLocaleString("ja")} 件`;
  },
  period: "期間",
  allTime: "記録の全部",
  lastMinutes(minutes) {
    return `直近 ${minutes} 分`;
  },
  more: "もっと見る",
  recordedFrom(time) {
    return `記録は ${time} から`;
  },
  tooMany(limit) {
    return `出せるのは新しい ${limit} 件まで。ほかは期間を絞ると見られる`;
  },
  failed: "トレースを取得できなかった",
  gone: "このトレースは、もう履歴に残っていない",
  noHistory: "サーバーが履歴を残していないので、この画面に届いた通信だけから出している",
};
