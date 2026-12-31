import type { GraphLook } from "../model/graph-look.ts";
import type { TopologyEdge } from "../model/topology.ts";
import { circleLayout } from "./circle-layout.ts";
import { type LayoutNode, type LayoutResult, layeredLayout } from "./layout.ts";
import type { LayoutDirection } from "./layout-direction.ts";

type LayoutScene = {
  nodeViews: ReadonlyMap<string, { width: number; height: number }>;
  graph: { edges: Iterable<TopologyEdge>; look: GraphLook };
};

/** 描画しているノードを、描画上の大きさで配置する */
export async function layoutScene(
  { nodeViews, graph }: LayoutScene,
  direction: LayoutDirection,
): Promise<LayoutResult> {
  const nodes: LayoutNode[] = [];
  for (const [id, { width, height }] of nodeViews) {
    nodes.push({ id, width, height });
  }
  const arrange = graph.look.arrangement === "circle" ? circleLayout : layeredLayout;
  return arrange(nodes, [...graph.edges], direction);
}
