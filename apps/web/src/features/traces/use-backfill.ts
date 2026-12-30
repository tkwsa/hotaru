import { useEffect, useState } from "react";
import { type BackfillResult, backfillTrace } from "../../model/backfill-trace.ts";
import type { FindTraceEvents } from "../../model/history.ts";
import type { Trace } from "../../model/trace.ts";

/** 通信が始まってから履歴に載るまでの長さの目安。サーバーの settleTime と揃える */
const SETTLE_MS = 20_000;

export type BackfillStatus = "loading" | BackfillResult;

/** 開いたトレースを履歴で補う。開いた時点でまだ届いていない通信のために、少し後でもう一度補う */
export function useBackfill(
  findInHistory: FindTraceEvents,
  trace: Trace | undefined,
): BackfillStatus {
  const [done, setDone] = useState<{ trace: Trace; result: BackfillResult }>();
  useEffect(
    function backfillOpened() {
      if (trace === undefined) {
        return;
      }
      const opened = trace;
      const controller = new AbortController();
      async function backfill(): Promise<void> {
        const result = await backfillTrace(findInHistory, opened, controller.signal);
        if (result !== undefined) {
          setDone({ trace: opened, result });
        }
      }
      void backfill();
      const timer = setTimeout(backfill, SETTLE_MS);
      return function stopBackfill() {
        clearTimeout(timer);
        controller.abort();
      };
    },
    [findInHistory, trace],
  );
  return done === undefined || done.trace !== trace ? "loading" : done.result;
}
