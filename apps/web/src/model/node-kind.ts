import type { CallEnds } from "./communication-event.ts";
import type { Topology } from "./topology.ts";

/** 通信の記録に付いている属性から分かる、相手の種類。普通のサービスは、自分の記録を送ってくるので付かない */
export const PEER_KINDS = ["database", "cache", "messaging", "unreported"] as const;
export type PeerKind = (typeof PEER_KINDS)[number];

/** サービスごとの種類。普通のサービスは undefined で入れ、まだ見ていないものと区別する */
export type NodeKinds = ReadonlyMap<string, PeerKind | undefined>;

/**
 * 確かさの順。記録が 1 件でも届けばサービスだと言えるが、届かないのは途中で欠けただけかもしれない。
 * ほかの 3 つの順に意味は無いが、通信を見る順で結果が変わらないよう、サーバーの event.Kind と揃えて決めておく。
 */
const RANKS: Record<PeerKind | "service", number> = {
  unreported: 0,
  messaging: 1,
  database: 2,
  cache: 3,
  service: 4,
};

function rankOf(kind: PeerKind | undefined): number {
  return RANKS[kind ?? "service"];
}

/** 通信の両端から分かった種類を足す。変わらなければ同じ Map を返す */
export function addKinds(kinds: NodeKinds, { source, target, targetKind }: CallEnds): NodeKinds {
  let next = kinds;
  const found = [
    [source, undefined],
    [target, targetKind],
  ] as const;
  for (const [id, kind] of found) {
    if (!next.has(id) || rankOf(kind) > rankOf(next.get(id))) {
      next = new Map(next).set(id, kind);
    }
  }
  return next;
}

export function kindsOf({ nodes }: Topology): NodeKinds {
  const kinds = new Map<string, PeerKind | undefined>();
  for (const { id, kind } of nodes) {
    kinds.set(id, kind);
  }
  return kinds;
}
