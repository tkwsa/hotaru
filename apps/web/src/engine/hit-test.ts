import type { Selection } from "../model/selection.ts";
import type { Point, TopologyEdge } from "../model/topology.ts";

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

/** point から tolerance 以内にある接続線のうち、もっとも近いものを返す。 */
export function findEdgeAt(
  point: Point,
  edges: Iterable<TopologyEdge>,
  positions: ReadonlyMap<string, Point>,
  tolerance: number,
): TopologyEdge | undefined {
  let nearest: TopologyEdge | undefined;
  let nearestDistance = tolerance;
  for (const edge of edges) {
    const from = positions.get(edge.source);
    const to = positions.get(edge.target);
    if (from === undefined || to === undefined) {
      continue;
    }
    const distance = distanceToSegment(point, from, to);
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
  edges: Iterable<TopologyEdge>,
  positions: ReadonlyMap<string, Point>,
  tolerance: number,
): Selection | undefined {
  if (nodeId !== undefined) {
    return { kind: "node", id: nodeId };
  }
  const edge = findEdgeAt(point, edges, positions, tolerance);
  return edge === undefined
    ? undefined
    : { kind: "edge", source: edge.source, target: edge.target };
}
