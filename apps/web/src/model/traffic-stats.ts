import { hostOf } from "./grouping.ts";
import { addPlace, mergePlaces, type PlaceStats, type Places } from "./place-stats.ts";
import { addSourceHost } from "./source-hosts.ts";
import { edgeKey } from "./topology.ts";
import type { RouteTraffic } from "./traffic-report.ts";
import {
  addTraffic,
  draftSummary,
  type SummaryDraft,
  type TrafficSummary,
} from "./traffic-summary.ts";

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

/** 足し込んでいる途中の集計 */
type Draft = EdgeStats &
  SummaryDraft & { places: Map<string, PlaceStats>; sourceHosts: Set<string> };

function draftOf(current: EdgeStats | undefined, { source, target }: RouteTraffic): Draft {
  return {
    ...draftSummary(current),
    source,
    target,
    protocol: "",
    lastOperation: "",
    places: new Map(current?.places),
    sourceHosts: new Set(current?.sourceHosts),
  };
}

/**
 * 通信を経路ごとの集計に足し込む。React が変化を検知できるよう、新しい Map と、通信のあった経路だけ
 * 新しい EdgeStats を作る。場所の多い経路でも、写すのは 1 回で済ませる。
 */
export function recordTraffic(
  edges: ReadonlyMap<string, EdgeStats>,
  routes: readonly RouteTraffic[],
): Map<string, EdgeStats> {
  const next = new Map(edges);
  const drafts = new Map<string, Draft>();
  for (const traffic of routes) {
    const key = edgeKey(traffic.source, traffic.target);
    const draft = drafts.get(key) ?? draftOf(edges.get(key), traffic);
    drafts.set(key, draft);
    next.set(key, draft);
    addTraffic(draft, traffic);
    draft.protocol = traffic.protocol;
    draft.lastOperation = traffic.lastOperation;
    addPlace(draft.places, traffic);
    addSourceHost(draft.sourceHosts, hostOf(traffic.sourcePlace));
  }
  return next;
}

/** サービス単位の受信・送信を、経路ごとの集計から組み立てる。 */
export function summarizeNode(edges: Iterable<EdgeStats>, nodeId: string): NodeStats {
  const incoming = draftSummary();
  const outgoing = draftSummary();
  const callers: string[] = [];
  const callees: string[] = [];
  const places: Places[] = [];
  for (const edge of edges) {
    if (edge.target === nodeId) {
      addTraffic(incoming, edge);
      callers.push(edge.source);
      places.push(edge.places);
    }
    if (edge.source === nodeId) {
      addTraffic(outgoing, edge);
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
