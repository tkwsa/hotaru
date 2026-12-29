import { edgeKey, type Topology, type TopologyEdge, type TopologyNode } from "./topology.ts";

/** 覚えておく経路の上限。ホストの名前は入れ替わることがあるので、使われていないものから捨てる */
const MAX_ROUTES = 1000;

/** 通信から見つかった経路。グラフを作り直すときに、それまで見えていたものを戻すために使う */
export class SeenRoutes {
  private readonly routes = new Map<string, TopologyEdge>();

  include({ source, target }: TopologyEdge): void {
    const key = edgeKey(source, target);
    const route = this.routes.get(key) ?? { source, target };
    // 最近使った経路を後ろに置き、上限を超えたら先頭から捨てる
    this.routes.delete(key);
    this.routes.set(key, route);
    if (this.routes.size > MAX_ROUTES) {
      const [oldest = key] = this.routes.keys();
      this.routes.delete(oldest);
    }
  }

  clear(): void {
    this.routes.clear();
  }

  /** base に、見つかった経路とその両端を足した図 */
  addTo(base: Topology): Topology {
    const nodes = new Map<string, TopologyNode>();
    const edges = new Map<string, TopologyEdge>();
    for (const node of base.nodes) {
      nodes.set(node.id, node);
    }
    for (const edge of base.edges) {
      edges.set(edgeKey(edge.source, edge.target), edge);
    }
    for (const [key, route] of this.routes) {
      for (const id of [route.source, route.target]) {
        nodes.set(id, nodes.get(id) ?? { id, label: id });
      }
      // 両端が同じ通信（同じホストの中など）は線にしない
      if (route.source !== route.target) {
        edges.set(key, route);
      }
    }
    return { nodes: [...nodes.values()], edges: [...edges.values()] };
  }
}
