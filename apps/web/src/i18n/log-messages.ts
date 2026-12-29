/** ログの文言 */
export type LogMessages = {
  recent: string;
  ofTrace: string;
  empty: string;
  failed: string;
};

export const EN_LOGS: LogMessages = {
  recent: "Recent logs",
  ofTrace: "Logs of this trace",
  empty: "No logs",
  failed: "Could not read the logs. Retrying…",
};

export const JA_LOGS: LogMessages = {
  recent: "最近のログ",
  ofTrace: "このトレースのログ",
  empty: "ログがない",
  failed: "ログを読めなかった。再試行中…",
};
