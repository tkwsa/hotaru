import type { Place } from "./communication-event.ts";
import { compareFailures, type FailureCount } from "./failure-ranking.ts";
import type { RouteTraffic } from "./traffic-report.ts";

/** 1 つの場所で受けた通信の集計 */
export type PlaceStats = FailureCount & {
  /** 受けた側が場所を送ってこなかった分は undefined */
  place: Place | undefined;
};

export type Places = ReadonlyMap<string, PlaceStats>;

/**
 * 経路ごとに覚えておく場所の上限。Pod は入れ替わるたびに名前が変わるので、使われていないものから捨てる。
 * 同時に動く台数より小さいと、動いている場所まで捨てて数え直しになる。
 */
const MAX_PLACES = 1000;

function keyOf(place: Place | undefined): string {
  return `${place?.instance ?? ""}\u0000${place?.host ?? ""}`;
}

/** 通信を places に足し込む */
export function addPlace(places: Map<string, PlaceStats>, traffic: RouteTraffic): void {
  const key = keyOf(traffic.targetPlace);
  const current = places.get(key);
  // 最近使った場所を後ろに置き、上限を超えたら先頭から捨てる
  places.delete(key);
  places.set(key, {
    place: traffic.targetPlace,
    count: (current?.count ?? 0) + traffic.count,
    errorCount: (current?.errorCount ?? 0) + traffic.errorCount,
  });
  if (places.size > MAX_PLACES) {
    const [oldest = key] = places.keys();
    places.delete(oldest);
  }
}

/** 経路ごとの集計を、サービス全体にまとめる。場所が 1 つも分からなければ空 */
export function mergePlaces(all: readonly Places[]): PlaceStats[] {
  const merged = new Map<string, PlaceStats>();
  for (const places of all) {
    for (const [key, stats] of places) {
      const current = merged.get(key);
      merged.set(key, {
        place: stats.place,
        count: stats.count + (current?.count ?? 0),
        errorCount: stats.errorCount + (current?.errorCount ?? 0),
      });
    }
  }
  if (merged.size === 0 || (merged.size === 1 && merged.has(keyOf(undefined)))) {
    return [];
  }
  return [...merged].sort(compareFailures).map(function statsOf([, stats]) {
    return stats;
  });
}
