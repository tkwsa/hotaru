import type { FindTraceEvents } from "./history.ts";
import { addToTrace, type Trace } from "./trace.ts";

/** partial は、画面に届いた通信が履歴に残っていなかったもの。merged でも、全部そろっているとは限らない */
export type BackfillResult = "merged" | "partial" | "failed";

/**
 * 通信が多いとサーバーは間引いてブラウザに送るので、届いた分だけではトレースが欠ける。
 * 履歴にある通信を trace に足す。中止されたら何も足さず undefined を返す。
 */
export async function backfillTrace(
  findInHistory: FindTraceEvents,
  trace: Trace,
  signal: AbortSignal,
): Promise<BackfillResult | undefined> {
  // 待っている間に届いた通信は履歴に間に合わないことがあるので、欠けているとはみなさない
  const shown = [...trace.events];
  try {
    const recorded = await findInHistory(trace.id, signal);
    if (signal.aborted) {
      return undefined;
    }
    const recordedIds = new Set<string>();
    for (const event of recorded) {
      recordedIds.add(event.id);
      addToTrace(trace, event);
    }
    const isPartial = shown.some(function isForgotten(event) {
      return !recordedIds.has(event.id);
    });
    return isPartial ? "partial" : "merged";
  } catch (error) {
    if (signal.aborted) {
      return undefined;
    }
    console.warn("Could not complete the trace from the history", error);
    return "failed";
  }
}
