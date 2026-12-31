import { FLOW_LOOK, type GraphLook, nodeIn } from "../model/graph-look.ts";
import { edgeKey, type Topology, type TopologyEdge, type TopologyNode } from "../model/topology.ts";

export type GraphChange = {
  addedNodes: readonly TopologyNode[];
  addedEdge: boolean;
};

/** 描画中のトポロジー。初期トポロジーに加えて、通信イベントで初めて見えたサービスや経路を取り込む。 */
export class TopologyGraph {
  look: GraphLook = FLOW_LOOK;
  private readonly nodeMap = new Map<string, TopologyNode>();
  private readonly edgeMap = new Map<string, TopologyEdge>();

  get nodes(): Iterable<TopologyNode> {
    return this.nodeMap.values();
  }

  get edges(): Iterable<TopologyEdge> {
    return this.edgeMap.values();
  }

  reset(topology: Topology, look: GraphLook = FLOW_LOOK): void {
    this.look = look;
    this.nodeMap.clear();
    this.edgeMap.clear();
    for (const node of topology.nodes) {
      this.nodeMap.set(node.id, look.unnamed?.id === node.id ? nodeIn(look, node.id) : node);
    }
    for (const edge of topology.edges) {
      if (this.nodeMap.has(edge.source) && this.nodeMap.has(edge.target)) {
        this.edgeMap.set(edgeKey(edge.source, edge.target), edge);
      }
    }
  }

  /** 通信の両端と経路を取り込み、新しく増えたものを返す。 */
  include(edge: TopologyEdge): GraphChange {
    const addedNodes: TopologyNode[] = [];
    for (const id of [edge.source, edge.target]) {
      if (this.nodeMap.has(id)) {
        continue;
      }
      const node = nodeIn(this.look, id);
      this.nodeMap.set(id, node);
      addedNodes.push(node);
    }
    const key = edgeKey(edge.source, edge.target);
    // 同じホストの中の通信は、ノードだけ足して線にはしない
    const addedEdge = edge.source !== edge.target && !this.edgeMap.has(key);
    if (addedEdge) {
      this.edgeMap.set(key, { source: edge.source, target: edge.target });
    }
    return { addedNodes, addedEdge };
  }
}
