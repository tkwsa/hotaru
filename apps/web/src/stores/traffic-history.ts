import type { TopologyEdge } from "../model/topology.ts";
import { TrafficHistory, type TrafficSpan } from "../model/traffic-history.ts";
import type { RouteTraffic } from "../model/traffic-report.ts";
import { selectRecent, useRecentTraffic } from "./recent-traffic.ts";

const LIVE_HISTORY = new TrafficHistory();

export function recordHistory(routes: readonly RouteTraffic[]): void {
  LIVE_HISTORY.add(routes, Date.now());
}

/** ends に合う、直近 10 分の通信。直近の集計が 1 秒ごとに更新されるのに合わせて描き直す */
export function useTrafficHistory(ends: Partial<TopologyEdge>): TrafficSpan[] {
  useRecentTraffic(selectRecent);
  return LIVE_HISTORY.read(ends, Date.now());
}
