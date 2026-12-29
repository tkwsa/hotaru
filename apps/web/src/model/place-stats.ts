import type { CommunicationEvent, Place } from "./communication-event.ts";

/** 1 つの場所で受けた通信の集計 */
export type PlaceStats = {
  /** 受けた側が場所を送ってこなかった分は undefined */
  place: Place | undefined;
  count: number;
  errorCount: number;
};

export type Places = ReadonlyMap<string, PlaceStats>;

/** 経路ごとに覚えておく場所の上限。Pod は入れ替わるたびに名前が変わるので、古いものから捨てる */
const MAX_PLACES = 100;

export const NO_PLACES: Places = new Map();

function keyOf(place: Place | undefined): string {
  return `${place?.instance ?? ""}\u0000${place?.host ?? ""}`;
}

/** 通信 1 件を足し込む。React が変化を検知できるよう新しい Map を返す */
export function recordPlace(places: Places, { targetPlace, status }: CommunicationEvent): Places {
  const key = keyOf(targetPlace);
  const current = places.get(key);
  const next = new Map(places);
  // 最近使った場所を後ろに置き、上限を超えたら先頭から捨てる
  next.delete(key);
  next.set(key, {
    place: targetPlace,
    count: (current?.count ?? 0) + 1,
    errorCount: (current?.errorCount ?? 0) + (status === "error" ? 1 : 0),
  });
  for (const oldest of next.keys()) {
    if (next.size <= MAX_PLACES) {
      break;
    }
    next.delete(oldest);
  }
  return next;
}

/** 失敗の多い順。同じなら名前順にして、通信のたびに並びが変わらないようにする */
function compare([keyA, a]: [string, PlaceStats], [keyB, b]: [string, PlaceStats]): number {
  return b.errorCount - a.errorCount || (keyA < keyB ? -1 : 1);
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
  return [...merged].sort(compare).map(function statsOf([, stats]) {
    return stats;
  });
}
