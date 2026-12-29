import { useEffect, useState } from "react";
import type { History, Timeline } from "../../model/history.ts";

const POLL_INTERVAL_MS = 5000;

/** receivedAt は受け取ったときの performance.now() */
export type LoadedTimeline = { timeline: Timeline; receivedAt: number };

/** 再生できる終わりの時刻。読み直すまでのあいだも、経った時間だけ進める */
export function settledToNow({ timeline, receivedAt }: LoadedTimeline): number {
  return timeline.settledTo + performance.now() - receivedAt;
}

/** サーバーの履歴の期間と通信数を、定期的に読み直す。読めないあいだは最後に読めたものを返す */
export function useTimeline(history: History): LoadedTimeline | undefined {
  const [loaded, setLoaded] = useState<LoadedTimeline>();
  useEffect(
    function pollTimeline() {
      const controller = new AbortController();
      function update(): void {
        history.fetchTimeline(controller.signal).then(
          function keep(timeline) {
            setLoaded({ timeline, receivedAt: performance.now() });
          },
          function ignoreFailure() {
            // サーバーに届かないことは、左上の接続状態で分かる
          },
        );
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
  return loaded;
}
