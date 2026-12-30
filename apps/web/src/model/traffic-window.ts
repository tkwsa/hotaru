import { WINDOW_SECONDS } from "./failure-window.ts";
import { edgeKey, type TopologyEdge } from "./topology.ts";
import type { RouteTraffic } from "./traffic-report.ts";
import { addTraffic, EMPTY_SUMMARY, type TrafficSummary } from "./traffic-summary.ts";

/** 供給元は 1 秒ごとに報告する。これだけ途絶えたら、接続が切れたことにまだ気づいていないだけかもしれない */
const SILENCE_MS = 5000;

export type RouteTotals = TrafficSummary & TopologyEdge;

export type RecentTraffic = {
  /** 実際に数えた長さ。数え始めて間もないうちは WINDOW_SECONDS より短い */
  seconds: number;
  routes: readonly RouteTotals[];
};

function addRoute(totals: Map<string, RouteTotals>, route: RouteTotals): void {
  const { source, target } = route;
  const key = edgeKey(source, target);
  const summary = addTraffic(totals.get(key) ?? EMPTY_SUMMARY, route);
  totals.set(key, { ...summary, source, target });
}

/**
 * 直近の通信を、届いた秒ごとに分けて経路単位で覚える。長さは障害の判定と同じ。
 * 時刻はミリ秒で、戻ることのない時計（performance.now）から渡す。
 */
export class TrafficWindow {
  private readonly buckets = new Map<number, Map<string, RouteTotals>>();
  private firstSecond: number | undefined;
  private lastAddedAt = 0;

  add(routes: readonly RouteTraffic[], now: number): void {
    const second = Math.floor(now / 1000);
    this.firstSecond ??= second;
    this.lastAddedAt = now;
    this.dropBefore(second - WINDOW_SECONDS);
    const bucket = this.buckets.get(second) ?? new Map<string, RouteTotals>();
    this.buckets.set(second, bucket);
    for (const route of routes) {
      addRoute(bucket, route);
    }
  }

  /**
   * 終わった秒だけを数える。途中の秒を含めると、報告がまだ届いていない分だけ毎秒の値が低く出る。
   * 数えられる秒がまだ無いか、報告が途絶えていれば undefined
   */
  read(now: number): RecentTraffic | undefined {
    if (now - this.lastAddedAt > SILENCE_MS) {
      this.clear();
    }
    const current = Math.floor(now / 1000);
    if (this.firstSecond === undefined || this.firstSecond === current) {
      return undefined;
    }
    this.dropBefore(current - WINDOW_SECONDS);
    const totals = new Map<string, RouteTotals>();
    for (const [second, bucket] of this.buckets) {
      for (const route of second < current ? bucket.values() : []) {
        addRoute(totals, route);
      }
    }
    const seconds = Math.min(WINDOW_SECONDS, current - this.firstSecond);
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
