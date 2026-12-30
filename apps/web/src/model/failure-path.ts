import type { CommunicationEvent } from "./communication-event.ts";
import { edgeKey } from "./topology.ts";

/** 失敗した通信どうしのつながり */
export type FailureGraph = {
  /** 失敗 → それを呼び出していて、同じく失敗した通信 */
  callers: ReadonlyMap<CommunicationEvent, CommunicationEvent>;
  /** 呼び出し元は成功した失敗。呼び出し元が吸収したか、結果を待たない通信 */
  absorbed: ReadonlySet<CommunicationEvent>;
};

/** 失敗が伝わった範囲 */
export type FailureSpread = {
  /** 巻き添えになったサービス。原因に近い順 */
  affected: readonly string[];
  /** 失敗が通った経路（キーは edgeKey） */
  edges: ReadonlySet<string>;
  /** その経路の両端のサービス */
  services: ReadonlySet<string>;
};

/** spanId はトレースの中でしか一意でない */
export function spanKey(traceId: string, spanId: string): string {
  return `${traceId}/${spanId}`;
}

export function linkFailures(
  failures: readonly CommunicationEvent[],
  hasSucceeded: (key: string) => boolean,
): FailureGraph {
  const bySpan = new Map<string, CommunicationEvent>();
  for (const event of failures) {
    // 1 つのメッセージを複数のサービスが受けると spanId が重なる。call-tree.ts と同じく最初のものを代表にする
    const key = spanKey(event.traceId, event.spanId);
    if (!bySpan.has(key)) {
      bySpan.set(key, event);
    }
  }
  for (const event of failures) {
    if (event.calleeSpanId) {
      bySpan.set(spanKey(event.traceId, event.calleeSpanId), event);
    }
  }
  const callers = new Map<CommunicationEvent, CommunicationEvent>();
  const absorbed = new Set<CommunicationEvent>();
  for (const event of failures) {
    if (!event.parentSpanId) {
      continue;
    }
    const parent = spanKey(event.traceId, event.parentSpanId);
    const caller = bySpan.get(parent);
    if (caller !== undefined && caller !== event) {
      callers.set(event, caller);
    } else if (hasSucceeded(parent)) {
      absorbed.add(event);
    }
  }
  return { callers, absorbed };
}

/** 原因の失敗から、呼び出し元へ 1 段ずつたどる。cause は原因のサービス */
export function spreadOf(
  cause: string,
  origins: readonly CommunicationEvent[],
  { callers, absorbed }: FailureGraph,
): FailureSpread {
  const affected = new Set<string>();
  const edges = new Set<string>();
  const services = new Set<string>();
  // たどりながら足す。Set なので、互いを呼び出し元とする壊れた記録でも止まる
  const reached = new Set(origins);
  for (const event of reached) {
    edges.add(edgeKey(event.source, event.target));
    services.add(event.source).add(event.target);
    // 呼び出し元の通信が見つからないときは入口とみなす。入口は失敗をそのまま受け取っている
    if (!absorbed.has(event) && event.source !== cause) {
      affected.add(event.source);
    }
    const caller = callers.get(event);
    if (caller !== undefined) {
      reached.add(caller);
    }
  }
  return { affected: [...affected], edges, services };
}
