import type { TopologyEdge } from "../../model/topology.ts";
import type { TrafficSummary } from "../../model/traffic-summary.ts";
import { sumTraffic } from "../../model/traffic-window.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import { selectRecent, useRecentTraffic } from "../../stores/recent-traffic.ts";

/** ある期間の集計 */
export type Period = { label: string; summary: TrafficSummary };

/** 足し込んだ集計（stores/communication-stats.ts）が、いつからのものか */
export function useTotalLabel(): string {
  const t = useMessages().traffic;
  return useCommunicationStats(selectIsPast) ? t.played : t.sinceOpened;
}

/** 詳細に並べる期間。total は ends に合う通信の、足し込んだ集計。過去を見ているあいだは直近を出さない */
export function usePeriods(total: TrafficSummary, ends: Partial<TopologyEdge>): Period[] {
  const t = useMessages().traffic;
  const isPast = useCommunicationStats(selectIsPast);
  const recent = useRecentTraffic(selectRecent);
  const periods = [{ label: useTotalLabel(), summary: total }];
  if (!isPast && recent !== undefined) {
    periods.unshift({ label: t.recent(recent.seconds), summary: sumTraffic(recent.routes, ends) });
  }
  return periods;
}
