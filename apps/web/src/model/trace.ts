import type { CommunicationEvent } from "./communication-event.ts";

/** 1 トレースに残す通信の上限。超えた分は件数だけ数える */
export const MAX_TRACE_EVENTS = 200;

/** traceId が同じ通信のまとまり。届いた通信を足していくので、中身は後から増える */
export type Trace = {
  readonly id: string;
  readonly events: CommunicationEvent[];
  omittedCount: number;
};

/** ある時点のトレースを、表示用に開始順へ並べたもの */
export type TraceTimeline = {
  /** 開始順。同時に始まったものは、呼び出し元が先に来るよう長い順 */
  events: readonly CommunicationEvent[];
  startedAt: number;
  durationMs: number;
  errorCount: number;
  omittedCount: number;
};

export function addToTrace(trace: Trace, event: CommunicationEvent): void {
  if (trace.events.length < MAX_TRACE_EVENTS) {
    trace.events.push(event);
  } else {
    trace.omittedCount += 1;
  }
}

function compareStart(a: CommunicationEvent, b: CommunicationEvent): number {
  return a.startedAt - b.startedAt || b.durationMs - a.durationMs;
}

export function buildTimeline(trace: Trace): TraceTimeline {
  const events = trace.events.toSorted(compareStart);
  const startedAt = events[0]?.startedAt ?? 0;
  let endedAt = startedAt;
  let errorCount = 0;
  for (const event of events) {
    endedAt = Math.max(endedAt, event.startedAt + event.durationMs);
    errorCount += event.status === "error" ? 1 : 0;
  }
  return {
    events,
    startedAt,
    durationMs: endedAt - startedAt,
    errorCount,
    omittedCount: trace.omittedCount,
  };
}
