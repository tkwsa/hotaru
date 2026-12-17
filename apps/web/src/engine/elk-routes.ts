import type { ElkExtendedEdge } from "elkjs/lib/elk.bundled.js";
import { edgeKey, type Point } from "../model/topology.ts";
import { bendsBetween, type EdgeRoute } from "./edge-path.ts";

/**
 * 端のノードからこれより近い折れ点は使わない。ELK は線をノードの縁の取り付け位置から出すので、
 * 縁のすぐ外に折れ点が入る。中心から描く線では、そこが小さなかぎ状の折れに見えてしまう
 */
const END_MARGIN = 40;

type Sized = { id: string; width: number };

/**
 * ELK の線の折れ点を、両端のノード中心に対する相対位置にする（キーは edgeKey）。
 * 残るのは、列をまたぐ線が途中の列でノードを避けるための折れ点
 */
export function routesOf(
  edges: readonly ElkExtendedEdge[],
  positions: ReadonlyMap<string, Point>,
  nodes: readonly Sized[],
): Map<string, EdgeRoute> {
  const halfWidths = new Map<string, number>();
  for (const node of nodes) {
    halfWidths.set(node.id, node.width / 2);
  }
  const routes = new Map<string, EdgeRoute>();
  for (const edge of edges) {
    const source = edge.sources[0];
    const target = edge.targets[0];
    const from = source === undefined ? undefined : positions.get(source);
    const to = target === undefined ? undefined : positions.get(target);
    if (source === undefined || target === undefined || from === undefined || to === undefined) {
      continue;
    }
    const sourceReach = (halfWidths.get(source) ?? 0) + END_MARGIN;
    const targetReach = (halfWidths.get(target) ?? 0) + END_MARGIN;
    const points: Point[] = [];
    for (const section of edge.sections ?? []) {
      for (const point of section.bendPoints ?? []) {
        if (Math.abs(point.x - from.x) > sourceReach && Math.abs(point.x - to.x) > targetReach) {
          points.push(point);
        }
      }
    }
    if (points.length > 0) {
      routes.set(edgeKey(source, target), bendsBetween(from, to, points));
    }
  }
  return routes;
}
