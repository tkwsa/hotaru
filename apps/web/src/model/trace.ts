import type { CommunicationEvent } from "./communication-event.ts";

/** 1 トレースに残す通信の上限。超えた分は件数だけ数える */
export const MAX_TRACE_EVENTS = 200;

/** traceId が同じ通信のまとまり。届いた通信を足していくので、中身は後から増える */
export type Trace = {
  readonly id: string;
  readonly events: CommunicationEvent[];
  omittedCount: number;
  errorCount: number;
};

/** ある時点のトレースを、表示用に開始順へ並べたもの */
export type TraceTimeline = {
  id: string;
  /** 開始順。同時に始まったものは、呼び出し元が先に来るよう長い順 */
  events: readonly CommunicationEvent[];
  startedAt: number;
  durationMs: number;
  /** 省略した通信も含む件数 */
  callCount: number;
  errorCount: number;
  omittedCount: number;
};

export function createTrace(id: string): Trace {
  return { id, events: [], omittedCount: 0, errorCount: 0 };
}

/** 貼り付けた ID を揃える。ID は小文字の 16 進数で届くので、大文字と前後の空白を許す */
export function normalizeTraceId(id: string): string {
  return id.trim().toLowerCase();
}

/** 通信を足す。Collector の再送で同じものが届いたら無視する */
export function addToTrace(trace: Trace, event: CommunicationEvent): void {
  const isKnown = trace.events.some(function hasSameId(known) {
    return known.id === event.id;
  });
  if (isKnown) {
    return;
  }
  trace.errorCount += event.status === "error" ? 1 : 0;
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
  for (const event of events) {
    endedAt = Math.max(endedAt, event.startedAt + event.durationMs);
  }
  return {
    id: trace.id,
    events,
    startedAt,
    durationMs: endedAt - startedAt,
    callCount: events.length + trace.omittedCount,
    errorCount: trace.errorCount,
    omittedCount: trace.omittedCount,
  };
}
