import { addRoute, type RouteDraft } from "./route-totals.ts";
import { sumTraffic } from "./sum-traffic.ts";
import { edgeKey, type TopologyEdge } from "./topology.ts";
import type { RouteTraffic } from "./traffic-report.ts";
import { addTraffic, draftSummary, type TrafficSummary } from "./traffic-summary.ts";

/** 1 区間の長さ。これより短いと、p95 を出せる件数になかなか届かない */
export const SPAN_MS = 30_000;
/** 覚えておく区間の数。合わせて 10 分 */
export const SPAN_COUNT = 20;

export type TrafficSpan = {
  startedAt: number;
  /**
   * 画面を開く前や、接続が切れていて何も届かなかった区間は undefined。
   * 一部だけ届いた区間は、届いた分だけを数えるので少なく出る
   */
  summary: TrafficSummary | undefined;
};

/**
 * 直近 10 分の通信を、届いた時刻で区切って経路ごとに覚える。
 * 時刻は Date.now で渡す。performance.now はスリープ中に止まることがあり、区間がずれる。
 */
export class TrafficHistory {
  private readonly spans = new Map<number, Map<string, RouteDraft>>();

  add(routes: readonly RouteTraffic[], now: number): void {
    const index = Math.floor(now / SPAN_MS);
    const span = this.spans.get(index) ?? new Map<string, RouteDraft>();
    this.spans.set(index, span);
    for (const route of routes) {
      addRoute(span, route);
    }
    for (const old of this.spans.keys()) {
      // 時計が戻ったときは、先の区間も消す。残すと、追いついたときに二重に数える
      if (old <= index - SPAN_COUNT || old > index) {
        this.spans.delete(old);
      }
    }
  }

  /** 1 つの経路の、end までに終わった区間の合計 */
  sumBefore({ source, target }: TopologyEdge, end: number): TrafficSummary {
    const sum = draftSummary();
    for (const [index, routes] of this.spans) {
      const route = routes.get(edgeKey(source, target));
      if (route !== undefined && (index + 1) * SPAN_MS <= end) {
        addTraffic(sum, route);
      }
    }
    return sum;
  }

  /** ends に合う通信を古い順に返す。最後は、まだ途中の今の区間 */
  read(ends: Partial<TopologyEdge>, now: number): TrafficSpan[] {
    const last = Math.floor(now / SPAN_MS);
    const read: TrafficSpan[] = [];
    for (let index = last - SPAN_COUNT + 1; index <= last; index++) {
      const span = this.spans.get(index);
      const summary = span && sumTraffic(span.values(), ends);
      read.push({ startedAt: index * SPAN_MS, summary });
    }
    return read;
  }
}
