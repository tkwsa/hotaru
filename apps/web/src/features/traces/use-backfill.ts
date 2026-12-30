import { useEffect, useState } from "react";
import { type BackfillResult, backfillTrace } from "../../model/backfill-trace.ts";
import type { FindTraceEvents } from "../../model/history.ts";
import type { Trace } from "../../model/trace.ts";

/** 通信が始まってから履歴に載るまでの長さの目安。サーバーの settleTime と揃える */
const SETTLE_MS = 20_000;

export type BackfillStatus = "loading" | BackfillResult;

/** 開いたトレースを履歴で補う。まだ届いていない通信のために間をおいて繰り返し、増えなくなったらやめる */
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
      let timer: ReturnType<typeof setTimeout> | undefined;
      let knownCount = -1;
      async function backfill(): Promise<void> {
        const result = await backfillTrace(findInHistory, opened, controller.signal);
        if (result === undefined) {
          return;
        }
        setDone({ trace: opened, result });
        const count = opened.events.length + opened.omitted.size;
        if (count !== knownCount || result === "failed") {
          knownCount = count;
          timer = setTimeout(backfill, SETTLE_MS);
        }
      }
      void backfill();
      return function stopBackfill() {
        clearTimeout(timer);
        controller.abort();
      };
    },
    [findInHistory, trace],
  );
  return done === undefined || done.trace !== trace ? "loading" : done.result;
}
