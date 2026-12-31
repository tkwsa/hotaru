import type { TopologyEdge } from "./topology.ts";
import { addTraffic, draftSummary, type TrafficSummary } from "./traffic-summary.ts";
import type { RouteTotals } from "./traffic-window.ts";

/** 指定した端に合う経路の合計。どちらも省けば全体 */
export function sumTraffic(
  routes: Iterable<RouteTotals>,
  { source, target }: Partial<TopologyEdge> = {},
): TrafficSummary {
  const sum = draftSummary();
  for (const route of routes) {
    const isSource = source === undefined || route.source === source;
    const isTarget = target === undefined || route.target === target;
    if (isSource && isTarget) {
      addTraffic(sum, route);
    }
  }
  return sum;
}
