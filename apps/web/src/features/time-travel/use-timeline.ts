import { useEffect, useState } from "react";
import type { History, Timeline } from "../../model/history.ts";

const POLL_INTERVAL_MS = 5000;

/** サーバーの履歴の期間と通信数を、定期的に読み直す。読めないあいだは最後に読めたものを返す */
export function useTimeline(history: History): Timeline | undefined {
  const [timeline, setTimeline] = useState<Timeline>();
  useEffect(
    function pollTimeline() {
      const controller = new AbortController();
      function update(): void {
        history.fetchTimeline(controller.signal).then(setTimeline, function ignoreFailure() {
          // サーバーに届かないことは、左上の接続状態で分かる
        });
      }
      update();
      const timer = setInterval(update, POLL_INTERVAL_MS);
      return function stopPolling() {
        clearInterval(timer);
        controller.abort();
      };
    },
    [history],
  );
  return timeline;
}
