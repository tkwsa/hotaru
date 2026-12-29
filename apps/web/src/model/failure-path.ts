import type { CommunicationEvent } from "./communication-event.ts";
import { edgeKey } from "./topology.ts";

/** 失敗した通信どうしのつながり。callers は、失敗 → それを呼び出していて同じく失敗した通信 */
export type FailureGraph = { callers: ReadonlyMap<CommunicationEvent, CommunicationEvent> };

/** 失敗が伝わった範囲 */
export type FailureSpread = {
  /** 巻き添えになったサービス。原因に近い順 */
  affected: readonly string[];
  /** 失敗が通った経路（キーは edgeKey） */
  edges: ReadonlySet<string>;
  /** その経路の両端のサービス */
  services: ReadonlySet<string>;
};

export function traceFailures(failures: readonly CommunicationEvent[]): FailureGraph {
  const bySpan = new Map<string, CommunicationEvent>();
  for (const event of failures) {
    bySpan.set(event.spanId, event);
  }
  for (const event of failures) {
    if (event.calleeSpanId) {
      bySpan.set(event.calleeSpanId, event);
    }
  }
  const callers = new Map<CommunicationEvent, CommunicationEvent>();
  for (const event of failures) {
    const caller = event.parentSpanId ? bySpan.get(event.parentSpanId) : undefined;
    if (caller !== undefined && caller !== event) {
      callers.set(event, caller);
    }
  }
  return { callers };
}

/** 原因の失敗から呼び出し元へたどる */
export function spreadOf(
  origins: readonly CommunicationEvent[],
  { callers }: FailureGraph,
): FailureSpread {
  const affected = new Set<string>();
  const edges = new Set<string>();
  const services = new Set<string>();
  const visited = new Set<CommunicationEvent>();
  for (const origin of origins) {
    let event: CommunicationEvent | undefined = origin;
    while (event !== undefined && !visited.has(event)) {
      visited.add(event);
      edges.add(edgeKey(event.source, event.target));
      services.add(event.source).add(event.target);
      const caller = callers.get(event);
      // 呼び出し元が失敗を吸収したか、結果を待たない通信なら、呼び出し元は巻き添えではない。
      // 呼び出し元の無い通信は入口なので、失敗をそのまま受け取っている
      if (caller !== undefined || !event.parentSpanId) {
        affected.add(event.source);
      }
      event = caller;
    }
  }
  const [origin] = origins;
  if (origin !== undefined) {
    affected.delete(origin.target);
  }
  return { affected: [...affected], edges, services };
}
