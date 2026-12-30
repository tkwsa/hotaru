import type { CommunicationEvent } from "./communication-event.ts";

/** 1 トレースに残す通信の上限。超えた分は件数だけ数える */
export const MAX_TRACE_EVENTS = 200;
/** 省略した通信のうち、二重に数えないよう ID を覚えておく数。終わらないトレースでメモリを使い切らないため */
const MAX_OMITTED_IDS = 10_000;

/** traceId が同じ通信のまとまり。届いた通信を足していくので、中身は後から増える */
export type Trace = {
  readonly id: string;
  readonly events: CommunicationEvent[];
  omittedCount: number;
  /** 省略した通信の ID と結果。新しいものだけ残す */
  readonly omitted: Map<string, CommunicationEvent["status"]>;
  errorCount: number;
};

export function createTrace(id: string): Trace {
  return { id, events: [], omittedCount: 0, omitted: new Map(), errorCount: 0 };
}

/** 貼り付けた ID を揃える。ID は小文字の 16 進数で届くので、大文字と前後の空白を許す */
export function normalizeTraceId(id: string): string {
  return id.trim().toLowerCase();
}

export function hasCall(trace: Trace, id: string): boolean {
  if (trace.omitted.has(id)) {
    return true;
  }
  return trace.events.some(function hasSameId(known) {
    return known.id === id;
  });
}

function omit(trace: Trace, id: string, status: CommunicationEvent["status"]): void {
  trace.omittedCount += 1;
  trace.omitted.set(id, status);
  const [oldest] = trace.omitted.keys();
  if (trace.omitted.size > MAX_OMITTED_IDS && oldest !== undefined) {
    trace.omitted.delete(oldest);
  }
}

/** 通信を足す。再送や履歴との重なりで同じものが届いたら無視する。いっぱいなら、成功より失敗を残す */
export function addToTrace(trace: Trace, event: CommunicationEvent): void {
  if (hasCall(trace, event.id)) {
    return;
  }
  const isError = event.status === "error";
  trace.errorCount += isError ? 1 : 0;
  if (trace.events.length < MAX_TRACE_EVENTS) {
    trace.events.push(event);
    return;
  }
  const replaced = isError ? trace.events.findLastIndex(isOk) : -1;
  const [dropped = event] = replaced < 0 ? [] : trace.events.splice(replaced, 1, event);
  omit(trace, dropped.id, dropped.status);
}

function isOk(event: CommunicationEvent): boolean {
  return event.status === "ok";
}

/** 同じ ID で別々に作られたトレースの通信を、trace に引き取る */
export function mergeTrace(trace: Trace, other: Trace): void {
  for (const event of other.events) {
    addToTrace(trace, event);
  }
  for (const [id, status] of other.omitted) {
    if (!hasCall(trace, id)) {
      trace.errorCount += status === "error" ? 1 : 0;
      omit(trace, id, status);
    }
  }
}
