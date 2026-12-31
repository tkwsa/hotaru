import { latencyOf } from "./latency.ts";
import type { RouteTotals } from "./route-totals.ts";
import { edgeKey, type TopologyEdge } from "./topology.ts";
import type { TrafficSummary } from "./traffic-summary.ts";

/** 普段より遅い経路。所要時間は p95 */
export type SlowRoute = TopologyEdge & {
  usualMs: number;
  latencyMs: number;
  since: number;
};

/** キーは edgeKey */
export type SlowRoutes = ReadonlyMap<string, SlowRoute>;

export const NO_SLOW_ROUTES: SlowRoutes = new Map();

/** 直近より前の、いつもの通信。まだ無ければ undefined */
export type FindUsual = (edge: TopologyEdge, now: number) => TrafficSummary | undefined;

const SLOW_RATIO = 2;
/** もともと速い経路の、気にしなくてよい揺れを拾わないための下限 */
const SLOW_EXTRA_MS = 100;
/** これだけ続いたら、それを普段とみなす */
const LASTS_MS = 10 * 60 * 1000;

function isSlow(latencyMs: number, usualMs: number): boolean {
  return latencyMs >= usualMs * SLOW_RATIO && latencyMs >= usualMs + SLOW_EXTRA_MS;
}

/** 直近の p95 が、普段の p95 より大きく延びた経路を見つける */
export class SlowRouteDetector {
  private readonly slow = new Map<string, SlowRoute>();
  private readonly findUsual: FindUsual;

  constructor(findUsual: FindUsual) {
    this.findUsual = findUsual;
  }

  /** recent は直近の経路ごとの集計。接続が切れているあいだは undefined で、何も言わない */
  check(recent: readonly RouteTotals[] | undefined, now: number): SlowRoutes {
    if (recent === undefined) {
      return NO_SLOW_ROUTES;
    }
    const checked = new Set<string>();
    for (const route of recent) {
      checked.add(edgeKey(route.source, route.target));
      this.checkRoute(route, now);
    }
    for (const key of this.slow.keys()) {
      if (!checked.has(key)) {
        this.slow.delete(key);
      }
    }
    return this.slow.size === 0 ? NO_SLOW_ROUTES : new Map(this.slow);
  }

  private checkRoute(route: RouteTotals, now: number): void {
    const { source, target } = route;
    const key = edgeKey(source, target);
    const known = this.slow.get(key);
    const latencyMs = latencyOf(route, 95);
    if (latencyMs === undefined) {
      // 件数が足りないだけで直ったとは言えないので、分かっている状態を続ける
      if (known !== undefined && now - known.since >= LASTS_MS) {
        this.slow.delete(key);
      }
      return;
    }
    // 遅い通信はそのうち普段の側にも混ざる。見つけたときの普段と比べ続けないと、すぐ直ったことになる
    const usualMs = known?.usualMs ?? this.usualOf(route, latencyMs, now);
    const since = known?.since ?? now;
    if (usualMs !== undefined && isSlow(latencyMs, usualMs) && now - since < LASTS_MS) {
      this.slow.set(key, { source, target, usualMs, latencyMs, since });
    } else {
      this.slow.delete(key);
    }
  }

  private usualOf(edge: TopologyEdge, latencyMs: number, now: number): number | undefined {
    // 普段がどれだけ速くても遅いとは言わないものは、履歴を足し合わせずに済ませる
    if (!isSlow(latencyMs, 0)) {
      return undefined;
    }
    const usual = this.findUsual(edge, now);
    return usual && latencyOf(usual, 95);
  }
}
