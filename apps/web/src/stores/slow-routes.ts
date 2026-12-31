import { create } from "zustand";
import { WINDOW_SECONDS } from "../model/failure-window.ts";
import { latencyOf } from "../model/latency.ts";
import {
  type FindUsual,
  NO_SLOW_ROUTES,
  SlowRouteDetector,
  type SlowRoutes,
} from "../model/slow-routes.ts";
import type { TopologyEdge } from "../model/topology.ts";
import type { TrafficSummary } from "../model/traffic-summary.ts";
import { selectIsPast, useCommunicationStats } from "./communication-stats.ts";
import { useRecentTraffic } from "./recent-traffic.ts";
import { sumHistoryBefore } from "./traffic-history.ts";

type SlowRoutesState = {
  /** 今の通信で、普段より遅い経路 */
  live: SlowRoutes;
};

export const useLiveSlowRoutes = create<SlowRoutesState>()(function initSlowRoutes() {
  return { live: NO_SLOW_ROUTES };
});

function selectLive(state: SlowRoutesState): SlowRoutes {
  return state.live;
}

/** 過去を見ているあいだは、見ている通信のものではないので空 */
export function useSlowRoutes(): SlowRoutes {
  const live = useLiveSlowRoutes(selectLive);
  const isPast = useCommunicationStats(selectIsPast);
  return isPast ? NO_SLOW_ROUTES : live;
}

/**
 * 直近の集計が更新されるたびに、普段と比べる。戻り値の関数で止める。
 * known は、履歴が足りないときに代わりに使う普段の通信（デモだけにある）
 */
export function watchSlowRoutes(known?: FindUsual): () => void {
  function findUsual(edge: TopologyEdge, now: number): TrafficSummary | undefined {
    const usual = sumHistoryBefore(edge, now - WINDOW_SECONDS * 1000);
    return latencyOf(usual, 95) === undefined ? known?.(edge, now) : usual;
  }
  const detector = new SlowRouteDetector(findUsual);
  return useRecentTraffic.subscribe(function check({ recent, refreshedAt }) {
    useLiveSlowRoutes.setState({ live: detector.check(recent, refreshedAt) });
  });
}
