import type { Selection } from "../model/selection.ts";
import type { Point, TopologyEdge } from "../model/topology.ts";
import type { EdgeSource } from "./edge.ts";
import { type EdgeRoute, routeOf, vertexAt } from "./edge-path.ts";

export function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.min(
          1,
          Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared),
        );
  return Math.hypot(point.x - (from.x + dx * t), point.y - (from.y + dy * t));
}

/** 折れ線の経路と point の距離。いちばん近い区間までの距離 */
export function distanceToPath(point: Point, from: Point, to: Point, route: EdgeRoute): number {
  let nearest = Number.POSITIVE_INFINITY;
  vertexAt(from, to, route, 0, start);
  for (let i = 1; i <= route.length + 1; i++) {
    vertexAt(from, to, route, i, end);
    nearest = Math.min(nearest, distanceToSegment(point, start, end));
    start.x = end.x;
    start.y = end.y;
  }
  return nearest;
}

const start: Point = { x: 0, y: 0 };
const end: Point = { x: 0, y: 0 };

/** point から tolerance 以内にある接続線のうち、もっとも近いものを返す。 */
export function findEdgeAt(
  point: Point,
  { graph, positions, routes }: EdgeSource,
  tolerance: number,
): TopologyEdge | undefined {
  let nearest: TopologyEdge | undefined;
  let nearestDistance = tolerance;
  for (const edge of graph.edges) {
    const from = positions.get(edge.source);
    const to = positions.get(edge.target);
    if (from === undefined || to === undefined) {
      continue;
    }
    const route = routeOf(routes, edge.source, edge.target);
    const distance = distanceToPath(point, from, to, route);
    if (distance <= nearestDistance) {
      nearest = edge;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** クリックで選ぶもの。ノードの上ならそのノード、そうでなければ近くの接続線、どちらも無ければ undefined */
export function selectionAt(
  point: Point,
  nodeId: string | undefined,
  edges: EdgeSource,
  tolerance: number,
): Selection | undefined {
  if (nodeId !== undefined) {
    return { kind: "node", id: nodeId };
  }
  const edge = findEdgeAt(point, edges, tolerance);
  return edge === undefined
    ? undefined
    : { kind: "edge", source: edge.source, target: edge.target };
}
