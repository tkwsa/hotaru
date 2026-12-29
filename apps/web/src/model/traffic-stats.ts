import type { CommunicationEvent } from "./communication-event.ts";
import { hostOf } from "./grouping.ts";
import {
  mergePlaces,
  NO_PLACES,
  type PlaceStats,
  type Places,
  recordPlace,
} from "./place-stats.ts";
import { addSourceHost } from "./source-hosts.ts";
import { edgeKey } from "./topology.ts";
import { addTraffic, EMPTY_SUMMARY, type TrafficSummary } from "./traffic-summary.ts";

export type EdgeStats = TrafficSummary & {
  source: string;
  target: string;
  protocol: string;
  lastOperation: string;
  /** 受けた側が動いている場所ごとの集計 */
  places: Places;
  /** 呼び出した側が動いているホスト */
  sourceHosts: ReadonlySet<string>;
};

export type NodeStats = {
  incoming: TrafficSummary;
  outgoing: TrafficSummary;
  callers: readonly string[];
  callees: readonly string[];
  /** このサービスが動いている場所。失敗の割合が高い順 */
  places: readonly PlaceStats[];
};

/** 通信 1 件を経路ごとの集計に足し込む。React が変化を検知できるよう新しい Map を返す。 */
export function recordEvent(
  edges: ReadonlyMap<string, EdgeStats>,
  event: CommunicationEvent,
): Map<string, EdgeStats> {
  const key = edgeKey(event.source, event.target);
  const current = edges.get(key);
  const traffic = addTraffic(current ?? EMPTY_SUMMARY, {
    count: 1,
    errorCount: event.status === "error" ? 1 : 0,
    totalDurationMs: event.durationMs,
    maxDurationMs: event.durationMs,
  });
  const next = new Map(edges);
  next.set(key, {
    ...traffic,
    source: event.source,
    target: event.target,
    protocol: event.protocol,
    lastOperation: event.operation,
    places: recordPlace(current?.places ?? NO_PLACES, event),
    sourceHosts: addSourceHost(current?.sourceHosts ?? new Set(), hostOf(event.sourcePlace)),
  });
  return next;
}

/** サービス単位の受信・送信を、経路ごとの集計から組み立てる。 */
export function summarizeNode(edges: Iterable<EdgeStats>, nodeId: string): NodeStats {
  let incoming = EMPTY_SUMMARY;
  let outgoing = EMPTY_SUMMARY;
  const callers: string[] = [];
  const callees: string[] = [];
  const places: Places[] = [];
  for (const edge of edges) {
    if (edge.target === nodeId) {
      incoming = addTraffic(incoming, edge);
      callers.push(edge.source);
      places.push(edge.places);
    }
    if (edge.source === nodeId) {
      outgoing = addTraffic(outgoing, edge);
      callees.push(edge.target);
    }
  }
  return {
    incoming,
    outgoing,
    callers: callers.sort(),
    callees: callees.sort(),
    places: mergePlaces(places),
  };
}
