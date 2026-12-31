import type { CallEnds, CommunicationEvent } from "./communication-event.ts";
import { bucketOf } from "./durations.ts";
import type { RecentFailures } from "./service-failures.ts";
import type { TrafficSummary } from "./traffic-summary.ts";

/** 1 つの経路の、ある期間の通信の集計。両端が動いている場所ごとに分かれている */
export type RouteTraffic = CallEnds &
  TrafficSummary & {
    protocol: string;
    lastOperation: string;
  };

/** 前の報告から後に、供給元が受け取った通信 */
export type TrafficReport = {
  calls: number;
  /** 描画を守るために、1 件ずつは届けなかった通信の件数 */
  heldBack: number;
  routes: readonly RouteTraffic[];
  /** 直近の失敗。デモは送らず、画面が自分で求める（stores/incidents.ts） */
  failures?: RecentFailures;
};

export function trafficOf(event: CommunicationEvent): RouteTraffic {
  const { source, sourcePlace, target, targetPlace, targetKind } = event;
  const { protocol, operation, durationMs } = event;
  return {
    source,
    sourcePlace,
    target,
    targetPlace,
    targetKind,
    protocol,
    lastOperation: operation,
    count: 1,
    errorCount: event.status === "error" ? 1 : 0,
    totalDurationMs: durationMs,
    maxDurationMs: durationMs,
    durations: new Map([[bucketOf(durationMs), 1]]),
  };
}

/** 間引かない供給元（デモ）が、通信 1 件ごとに出す報告 */
export function reportOf(event: CommunicationEvent): TrafficReport {
  return { calls: 1, heldBack: 0, routes: [trafficOf(event)] };
}
