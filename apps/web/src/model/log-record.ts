export type LogSeverity = "debug" | "info" | "warn" | "error";

/** サービスが書いたログ 1 件。time は Unix ミリ秒 */
export type LogRecord = {
  id: string;
  time: number;
  service: string;
  severity: LogSeverity;
  body: string;
  /** リクエストの処理中に書かれたものでなければ空 */
  traceId: string;
};

/** サービスかトレースのどちらかで探す */
export type LogQuery = { service: string } | { traceId: string };

/** enabled は、サーバーがログを残す設定か。logs は新しい順で、truncated なら古いものを省いている */
export type LogsResult = { enabled: boolean; logs: readonly LogRecord[]; truncated: boolean };

export type FetchLogs = (query: LogQuery, signal: AbortSignal) => Promise<LogsResult>;
