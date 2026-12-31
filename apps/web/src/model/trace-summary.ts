import type { Selection } from "./selection.ts";

/** 一覧に出すトレース。数えるのは、記録に残っている通信だけ */
export type TraceSummary = {
  id: string;
  /** 最初に始まった通信の操作名 */
  operation: string;
  startedAt: number;
  /** 最初の通信が始まってから、最後の通信が終わるまで。リクエスト全体はもっと長いことがある */
  durationMs: number;
  callCount: number;
  errorCount: number;
  /** 失敗のうち、選んだものが受けた通信か、選んだ経路で起きた件数。分からなければ undefined */
  ownErrorCount: number | undefined;
};

export type TraceFilter = {
  selection: Selection;
  /** どこかで失敗したトレースだけにする */
  errorsOnly: boolean;
  /** 選んだものの通信が、今からこの長さのあいだに始まったトレースだけにする。undefined なら記録の全部 */
  periodMs: number | undefined;
};

/** 新しい順のトレース。enabled が false なら、サーバーは履歴を残していない */
export type TraceListing = {
  enabled: boolean;
  traces: readonly TraceSummary[];
  hasMore: boolean;
  /** これより前の通信は記録に無い */
  recordedFrom: number;
};

/** 一度に取り出せるトレースの上限。サーバーの MaxTraces と揃える */
export const MAX_LISTED_TRACES = 200;

export type FetchTraces = (
  filter: TraceFilter,
  limit: number,
  signal: AbortSignal,
) => Promise<TraceListing>;
