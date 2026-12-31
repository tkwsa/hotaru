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

export type CallCounts = Pick<TrafficSummary, "count" | "errorCount">;

/** 全体の件数と失敗だけの合計。過去の再生中は毎フレーム呼ばれるので、所要時間までは足さない */
export function sumCalls(routes: Iterable<CallCounts>): CallCounts {
  let count = 0;
  let errorCount = 0;
  for (const route of routes) {
    count += route.count;
    errorCount += route.errorCount;
  }
  return { count, errorCount };
}
