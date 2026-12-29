import type { CommunicationEvent } from "./communication-event.ts";

/** depth は呼び出しの深さ。0 は、呼び出し元の通信が無いか分からないもの */
export type TraceCall = { event: CommunicationEvent; depth: number };

/**
 * 通信を、呼び出し元のすぐ下に並べ替える。events は開始順で、同じ呼び出し元の中ではその順を保つ。
 * 呼び出し元がまだ届いていない通信は、いちばん外側に置く。
 */
export function orderByCaller(events: readonly CommunicationEvent[]): TraceCall[] {
  const bySpan = new Map<string, CommunicationEvent>();
  for (const event of events) {
    // 1 つのメッセージを複数のサービスが受けると spanId が重なる。最初のものを代表にする
    if (!bySpan.has(event.spanId)) {
      bySpan.set(event.spanId, event);
    }
  }
  for (const event of events) {
    if (event.calleeSpanId) {
      bySpan.set(event.calleeSpanId, event);
    }
  }

  const roots: CommunicationEvent[] = [];
  const children = new Map<CommunicationEvent, CommunicationEvent[]>();
  for (const event of events) {
    const caller = event.parentSpanId ? bySpan.get(event.parentSpanId) : undefined;
    if (caller === undefined) {
      roots.push(event);
    } else {
      const siblings = children.get(caller);
      if (siblings === undefined) {
        children.set(caller, [event]);
      } else {
        siblings.push(event);
      }
    }
  }

  const calls: TraceCall[] = [];
  const placed = new Set<CommunicationEvent>();
  function place(event: CommunicationEvent, depth: number): void {
    if (placed.has(event)) {
      return;
    }
    placed.add(event);
    calls.push({ event, depth });
    for (const child of children.get(event) ?? []) {
      place(child, depth + 1);
    }
  }
  for (const root of roots) {
    place(root, 0);
  }
  // 互いを呼び出し元とする壊れた記録でも、行を消さない
  for (const event of events) {
    place(event, 0);
  }
  return calls;
}
