import { edgeKey, type TopologyEdge } from "./topology.ts";
import type { RouteTraffic } from "./traffic-report.ts";
import { addTraffic, EMPTY_SUMMARY, type TrafficSummary } from "./traffic-summary.ts";

/** 「直近」と呼ぶ長さ。障害の判定（サーバーの failures パッケージ）と同じ */
export const RECENT_SECONDS = 30;

export type RouteTotals = TrafficSummary & TopologyEdge;

export type RecentTraffic = {
  /** 実際に数えた長さ。数え始めて間もないうちは RECENT_SECONDS より短い */
  seconds: number;
  routes: readonly RouteTotals[];
};

function addRoute(totals: Map<string, RouteTotals>, route: RouteTotals): void {
  const { source, target } = route;
  const key = edgeKey(source, target);
  const summary = addTraffic(totals.get(key) ?? EMPTY_SUMMARY, route);
  totals.set(key, { ...summary, source, target });
}

/** 直近の通信を、届いた秒ごとに分けて経路単位で覚える。時刻は Unix ミリ秒で受け取る */
export class TrafficWindow {
  private readonly buckets = new Map<number, Map<string, RouteTotals>>();
  private firstSecond: number | undefined;

  add(routes: readonly RouteTraffic[], now: number): void {
    const second = Math.floor(now / 1000);
    this.firstSecond ??= second;
    this.dropBefore(second - RECENT_SECONDS + 1);
    const bucket = this.buckets.get(second) ?? new Map<string, RouteTotals>();
    this.buckets.set(second, bucket);
    for (const route of routes) {
      addRoute(bucket, route);
    }
  }

  /** まだ何も届いていなければ undefined */
  read(now: number): RecentTraffic | undefined {
    if (this.firstSecond === undefined) {
      return undefined;
    }
    const second = Math.floor(now / 1000);
    this.dropBefore(second - RECENT_SECONDS + 1);
    const totals = new Map<string, RouteTotals>();
    for (const bucket of this.buckets.values()) {
      for (const route of bucket.values()) {
        addRoute(totals, route);
      }
    }
    // 時計が戻っても、0 秒や負の長さにはしない
    const seconds = Math.max(1, Math.min(RECENT_SECONDS, second - this.firstSecond + 1));
    return { seconds, routes: [...totals.values()] };
  }

  clear(): void {
    this.buckets.clear();
    this.firstSecond = undefined;
  }

  private dropBefore(oldest: number): void {
    for (const second of this.buckets.keys()) {
      if (second < oldest) {
        this.buckets.delete(second);
      }
    }
  }
}

/** 指定した端に合う経路の合計。どちらも省けば全体 */
export function sumTraffic(
  routes: Iterable<RouteTotals>,
  { source, target }: Partial<TopologyEdge> = {},
): TrafficSummary {
  let sum = EMPTY_SUMMARY;
  for (const route of routes) {
    const isSource = source === undefined || route.source === source;
    const isTarget = target === undefined || route.target === target;
    if (isSource && isTarget) {
      sum = addTraffic(sum, route);
    }
  }
  return sum;
}
