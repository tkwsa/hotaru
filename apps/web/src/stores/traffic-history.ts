import type { TopologyEdge } from "../model/topology.ts";
import { TrafficHistory, type TrafficSpan } from "../model/traffic-history.ts";
import type { RouteTraffic } from "../model/traffic-report.ts";
import type { TrafficSummary } from "../model/traffic-summary.ts";
import { selectRefreshedAt, useRecentTraffic } from "./recent-traffic.ts";

const LIVE_HISTORY = new TrafficHistory();

export function recordHistory(routes: readonly RouteTraffic[]): void {
  LIVE_HISTORY.add(routes, Date.now());
}

/** 1 つの経路の、end までの通信 */
export function sumHistoryBefore(edge: TopologyEdge, end: number): TrafficSummary {
  return LIVE_HISTORY.sumBefore(edge, end);
}

/** ends に合う、直近 10 分の通信。接続が切れていても、記録の無い時間が進むのが見えるよう 1 秒ごとに読み直す */
export function useTrafficHistory(ends: Partial<TopologyEdge>): TrafficSpan[] {
  return LIVE_HISTORY.read(ends, useRecentTraffic(selectRefreshedAt));
}
