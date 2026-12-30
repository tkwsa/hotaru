import type { TopologyEdge, TopologyNode } from "../model/topology.ts";

/** 描画中のグラフ。中身は通信に合わせて増えていく */
type ShownGraph = {
  readonly nodes: Iterable<TopologyNode>;
  readonly edges: Iterable<TopologyEdge>;
};

const EMPTY: ShownGraph = { nodes: [], edges: [] };
let current = EMPTY;

/** 描画を作ったときに渡し、片付けるときに undefined を渡す */
export function setShownGraph(graph: ShownGraph | undefined): void {
  current = graph ?? EMPTY;
}

/** 今グラフに出ているもの。過去を見ているあいだに今の通信で見つかったサービスは、まだ入らない */
export function shownGraph(): ShownGraph {
  return current;
}
