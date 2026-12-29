import { useEffect, useState } from "react";
import type { FetchLogs, LogQuery, LogsResult } from "../../model/log-record.ts";

const POLL_INTERVAL_MS = 3000;

/**
 * ログを読み、新しいものを定期的に読み直す。query は useMemo で固定して渡す。
 * サーバーがログを残さない設定なら 1 回でやめる。paused のあいだは最後に読んだものを返す。
 */
export function useLogs(fetchLogs: FetchLogs, query: LogQuery, paused: boolean) {
  const [result, setResult] = useState<LogsResult>();
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(
    function followLogs() {
      if (paused) {
        return;
      }
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      async function load(): Promise<void> {
        let isEnabled = true;
        try {
          const next = await fetchLogs(query, controller.signal);
          if (controller.signal.aborted) {
            return;
          }
          isEnabled = next.enabled;
          setResult(next);
          setHasFailed(false);
        } catch (error) {
          if (controller.signal.aborted) {
            return;
          }
          console.warn("Could not read the logs", error);
          setHasFailed(true);
        }
        if (isEnabled) {
          timer = setTimeout(load, POLL_INTERVAL_MS);
        }
      }
      void load();
      return function stopFollowing() {
        controller.abort();
        clearTimeout(timer);
      };
    },
    [fetchLogs, query, paused],
  );
  return { result, hasFailed };
}
