import type { Selection } from "../model/selection.ts";

/** トレースの一覧の文言。失敗がトレース全体のものか、選んだもの自身のものかを区別する */
export type TraceListMessages = {
  recent: string;
  /** トレースのどこかに失敗があれば残す絞り込み */
  withErrors: string;
  errorCount: (count: number) => string;
  ownErrorCount: (kind: Selection["kind"], count: number) => string;
};

const EN_PLACES = {
  node: "received by this service",
  edge: "on this route",
  host: "received by this host",
};
const JA_PLACES = {
  node: "このサービスが受けた分",
  edge: "この経路",
  host: "このホストが受けた分",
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
};

export const JA_TRACE_LIST: TraceListMessages = {
  recent: "最近のトレース",
  withErrors: "どこかで失敗したもの",
  errorCount(count) {
    return `トレース全体の失敗 ${count.toLocaleString("ja")} 件`;
  },
  ownErrorCount(kind, count) {
    return `${JA_PLACES[kind]} ${count.toLocaleString("ja")} 件`;
  },
};
