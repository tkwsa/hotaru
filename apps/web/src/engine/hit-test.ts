import type { Selection } from "../model/selection.ts";
import type { Point, TopologyEdge } from "../model/topology.ts";
import { type EdgePath, vertexAt } from "./edge-path.ts";
import { type EdgeSource, pathOf } from "./edge-source.ts";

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
export function distanceToPath(point: Point, path: EdgePath): number {
  let nearest = Number.POSITIVE_INFINITY;
  vertexAt(path, 0, start);
  for (let i = 1; i <= path.route.length + 1; i++) {
    vertexAt(path, i, end);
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
  source: EdgeSource,
  tolerance: number,
): TopologyEdge | undefined {
  let nearest: TopologyEdge | undefined;
  let nearestDistance = tolerance;
  for (const edge of source.graph.edges) {
    const path = pathOf(source, edge);
    if (path === undefined) {
      continue;
    }
    const distance = distanceToPath(point, path);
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
