import { WINDOW_SECONDS } from "./failure-window.ts";
import { latencyOf } from "./latency.ts";
import type { RouteTotals } from "./route-totals.ts";
import { edgeKey, type TopologyEdge } from "./topology.ts";
import type { TrafficSummary } from "./traffic-summary.ts";
import type { RecentTraffic } from "./traffic-window.ts";

/** 普段より遅い経路。所要時間は p95 */
export type SlowRoute = TopologyEdge & {
  usualMs: number;
  latencyMs: number;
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

/** 遅いと見つけたときの普段の値 */
type Found = { usualMs: number; since: number };

/** 直近の p95 が、普段の p95 より大きく延びた経路を見つける */
export class SlowRouteDetector {
  private readonly slow = new Map<string, SlowRoute>();
  /**
   * 遅い通信はそのうち履歴にも混ざり、普段の値が上がる。また遅くなったときも気づけるよう、
   * いったん直っても、見つけてから LASTS_MS が過ぎるまでは同じ値と比べる
   */
  private readonly found = new Map<string, Found>();
  private readonly findUsual: FindUsual;

  constructor(findUsual: FindUsual) {
    this.findUsual = findUsual;
  }

  /** 接続が切れているあいだは recent が undefined で、何も言わない */
  check(recent: RecentTraffic | undefined, now: number): SlowRoutes {
    if (recent === undefined) {
      return NO_SLOW_ROUTES;
    }
    for (const [key, { since }] of this.found) {
      if (now - since >= LASTS_MS) {
        this.found.delete(key);
        this.slow.delete(key);
      }
    }
    const checked = new Set<string>();
    for (const route of recent.routes) {
      const key = edgeKey(route.source, route.target);
      checked.add(key);
      this.checkRoute(key, route, now);
    }
    for (const key of this.slow.keys()) {
      // つなぎ直した直後は、まだ届いていないだけかもしれない
      if (!checked.has(key) && recent.seconds >= WINDOW_SECONDS) {
        this.slow.delete(key);
      }
    }
    return this.slow.size === 0 ? NO_SLOW_ROUTES : new Map(this.slow);
  }

  private checkRoute(key: string, route: RouteTotals, now: number): void {
    const { source, target, maxDurationMs } = route;
    const latencyMs = latencyOf(route, 95);
    const found = this.found.get(key) ?? this.find(route, latencyMs, now);
    // 件数が足りなくても、いちばん長いものまで速ければ直っている
    if (found === undefined || !isSlow(latencyMs ?? maxDurationMs, found.usualMs)) {
      this.slow.delete(key);
    } else if (latencyMs !== undefined) {
      // また遅くなったときは、そこから数え直す
      const since = this.slow.has(key) ? found.since : now;
      this.found.set(key, { usualMs: found.usualMs, since });
      this.slow.set(key, { source, target, usualMs: found.usualMs, latencyMs });
    }
  }

  private find(edge: TopologyEdge, latencyMs: number | undefined, now: number): Found | undefined {
    // 普段がどれだけ速くても遅いとは言わないものは、履歴を足し合わせずに済ませる
    const usual = isSlow(latencyMs ?? 0, 0) ? this.findUsual(edge, now) : undefined;
    const usualMs = usual && latencyOf(usual, 95);
    return usualMs === undefined ? undefined : { usualMs, since: now };
  }
}
