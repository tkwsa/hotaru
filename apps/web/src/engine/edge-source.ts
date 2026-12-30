import { edgeKey, type Point, type TopologyEdge } from "../model/topology.ts";
import { type EdgeRoute, STRAIGHT } from "./bend.ts";
import type { EdgePath } from "./edge-path.ts";
import type { NodeShape } from "./node-border.ts";

/** 接続線を描くのに使うもの。Scene がそのまま当てはまる */
export type EdgeSource = {
  graph: { edges: Iterable<TopologyEdge> };
  positions: ReadonlyMap<string, Point>;
  nodeViews: ReadonlyMap<string, NodeShape>;
  routes: ReadonlyMap<string, EdgeRoute>;
};

/** source → target の線の経路。両端のノードがそろっていなければ undefined */
export function pathOf(
  { positions, nodeViews, routes }: Omit<EdgeSource, "graph">,
  { source, target }: TopologyEdge,
): EdgePath | undefined {
  const from = positions.get(source);
  const to = positions.get(target);
  const fromShape = nodeViews.get(source);
  const toShape = nodeViews.get(target);
  if (!from || !to || !fromShape || !toShape) {
    return undefined;
  }
  return {
    from: { center: from, shape: fromShape },
    to: { center: to, shape: toShape },
    route: routes.get(edgeKey(source, target)) ?? STRAIGHT,
  };
}
