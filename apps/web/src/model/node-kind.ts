import type { CallEnds } from "./communication-event.ts";
import type { Topology } from "./topology.ts";

/** 通信の記録に付いている属性から分かる、相手の種類。普通のサービスは、自分の記録を送ってくるので付かない */
export const PEER_KINDS = ["database", "cache", "messaging", "unreported"] as const;
export type PeerKind = (typeof PEER_KINDS)[number];

/** サービスごとの種類。普通のサービスは undefined で入れ、まだ見ていないものと区別する */
export type NodeKinds = ReadonlyMap<string, PeerKind | undefined>;

/** 確かさの順。記録が 1 件でも届けばサービスだと言えるが、届かないのは途中で欠けただけかもしれない */
function rankOf(kind: PeerKind | undefined): number {
  if (kind === undefined) {
    return 2;
  }
  return kind === "unreported" ? 0 : 1;
}

/** 通信の両端から分かった種類を足す。サーバーの event.Kind.Outranks と同じ決め方。変わらなければ同じ Map を返す */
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
