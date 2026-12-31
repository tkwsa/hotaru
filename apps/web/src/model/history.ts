import type { CommunicationEvent, CommunicationEventListener } from "./communication-event.ts";
import type { FetchLogs } from "./log-record.ts";
import type { FetchTraces } from "./trace-summary.ts";

/** 記録に残っているトレースの通信を取り出す。無ければ空。取り出せなければ reject する */
export type FindTraceEvents = (
  id: string,
  signal: AbortSignal,
) => Promise<readonly CommunicationEvent[]>;

export type TimelineBucket = { count: number; errors: number };

/** 記録が残っている期間の通信数。時刻は Unix ミリ秒で、buckets は期間を等分したもの */
export type Timeline = {
  from: number;
  to: number;
  /** これより後に始まった通信は、まだ届ききっていない。再生できるのはここまで */
  settledTo: number;
  /** 記録の始まり。dropped なら、残っているうちでいちばん古い通信の時刻（サーバーでは届いた時刻、デモでは始まった時刻） */
  recordedFrom: number;
  /** 上限に達して、古い通信を捨てた */
  dropped: boolean;
  /** 保存している通信の件数と、その上限 */
  count: number;
  capacity: number;
  /** 上限に達して捨てた件数 */
  droppedCount: number;
  /** 最後の通信を記録した時刻。まだ無ければ 0 */
  lastRecordedAt: number;
  buckets: readonly TimelineBucket[];
};

/** from（含む）から to（含まない）までに始まった通信を、開始順に持つ。続きは to から */
export type HistoryWindow = { events: readonly CommunicationEvent[]; to: number };

export type FetchEvents = (from: number, to: number, signal: AbortSignal) => Promise<HistoryWindow>;

/** 通信の履歴。サーバーが持つものと、デモでブラウザが持つものがある */
export type History = {
  findTraceEvents: FindTraceEvents;
  fetchTraces: FetchTraces;
  fetchTimeline: (signal: AbortSignal) => Promise<Timeline>;
  fetchEvents: FetchEvents;
  fetchLogs: FetchLogs;
  /** ブラウザで記録する履歴だけが持つ。届いた通信を渡す */
  record?: CommunicationEventListener;
};
