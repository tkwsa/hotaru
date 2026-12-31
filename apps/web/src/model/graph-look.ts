import type { TopologyNode } from "./topology.ts";

/** ノードの並べ方。flow は呼び出しの流れに沿って、circle は互いに呼び合うものを円形に並べる */
export type Arrangement = "flow" | "circle";

/** グラフの見せ方 */
export type GraphLook = {
  arrangement: Arrangement;
  /** 名前の分からない相手をまとめたノードと、その表示名 */
  unnamed?: { id: string; label: string };
};

export const FLOW_LOOK: GraphLook = { arrangement: "flow" };

/** 通信から見つかったノードの、見せ方に合わせた表示 */
export function nodeIn({ unnamed }: GraphLook, id: string): TopologyNode {
  return unnamed?.id === id ? { ...unnamed, isGroup: true } : { id, label: id };
}
