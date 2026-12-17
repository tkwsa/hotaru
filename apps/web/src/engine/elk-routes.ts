import type { ElkExtendedEdge } from "elkjs/lib/elk.bundled.js";
import { edgeKey, type Point } from "../model/topology.ts";
import { bendsBetween, type EdgeRoute } from "./edge-path.ts";

/**
 * 端のノードの中心から「最大のノード幅の半分 + これ」より近い折れ点は使わない。ELK は線をノードの縁
 * （列の境界付近）から出すので、そこに折れ点が入る。中心から描く線では、小さなかぎ状の折れに見えてしまう。
 * 列の境界はその列でいちばん広いノードで決まるので、ノードごとではなく最大の幅で判定する
 */
const END_MARGIN = 40;

type Sized = { width: number };

/**
 * ELK の線の折れ点を、両端のノード中心に対する相対位置にする（キーは edgeKey）。
 * 残るのは、列をまたぐ線が途中の列でノードを避けるための折れ点
 */
export function routesOf(
  edges: readonly ElkExtendedEdge[],
  positions: ReadonlyMap<string, Point>,
  nodes: readonly Sized[],
): Map<string, EdgeRoute> {
  let maxHalfWidth = 0;
  for (const node of nodes) {
    maxHalfWidth = Math.max(maxHalfWidth, node.width / 2);
  }
  const reach = maxHalfWidth + END_MARGIN;
  const routes = new Map<string, EdgeRoute>();
  for (const edge of edges) {
    const source = edge.sources[0];
    const target = edge.targets[0];
    const from = source === undefined ? undefined : positions.get(source);
    const to = target === undefined ? undefined : positions.get(target);
    if (source === undefined || target === undefined || from === undefined || to === undefined) {
      continue;
    }
    const points: Point[] = [];
    for (const section of edge.sections ?? []) {
      for (const point of section.bendPoints ?? []) {
        if (Math.abs(point.x - from.x) > reach && Math.abs(point.x - to.x) > reach) {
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
