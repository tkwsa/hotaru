import { edgeKey, type TopologyEdge } from "./topology.ts";
import {
  addTraffic,
  draftSummary,
  type SummaryDraft,
  type TrafficSummary,
} from "./traffic-summary.ts";

/** 経路ごとの、ある期間の集計 */
export type RouteTotals = TrafficSummary & TopologyEdge;

export type RouteDraft = SummaryDraft & TopologyEdge;

export function addRoute(totals: Map<string, RouteDraft>, route: RouteTotals): void {
  const { source, target } = route;
  const key = edgeKey(source, target);
  const draft = totals.get(key) ?? { ...draftSummary(), source, target };
  totals.set(key, draft);
  addTraffic(draft, route);
}
