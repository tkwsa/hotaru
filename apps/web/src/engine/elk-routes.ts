import type { ElkExtendedEdge } from "elkjs/lib/elk.bundled.js";
import { edgeKey, type Point } from "../model/topology.ts";
import { bendsBetween, type EdgeRoute } from "./bend.ts";
import type { LayoutDirection } from "./layout-direction.ts";

/**
 * 端のノードの中心から「層の向きに見た最大のノードの大きさの半分 + これ」より近い折れ点は使わない。ELK は線をノードの縁
 * （層の境界付近）から出すので、そこに折れ点が入る。中心どうしを結ぶ向きに引く線では、小さなかぎ状の折れに見えてしまう。
 * 層の境界はその層でいちばん大きいノードで決まるので、ノードごとではなく最大の大きさで判定する
 */
const END_MARGIN = 40;

type Sized = { width: number; height: number };

/**
 * ELK の線の折れ点を、両端のノード中心に対する相対位置にする（キーは edgeKey）。
 * 残るのは、層をまたぐ線が途中の層でノードを避けるための折れ点
 */
export function routesOf(
  edges: readonly ElkExtendedEdge[],
  positions: ReadonlyMap<string, Point>,
  nodes: readonly Sized[],
  direction: LayoutDirection,
): Map<string, EdgeRoute> {
  const axis = direction === "RIGHT" ? "x" : "y";
  const length = direction === "RIGHT" ? "width" : "height";
  let maxHalf = 0;
  for (const node of nodes) {
    maxHalf = Math.max(maxHalf, node[length] / 2);
  }
  const reach = maxHalf + END_MARGIN;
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
        if (
          Math.abs(point[axis] - from[axis]) > reach &&
          Math.abs(point[axis] - to[axis]) > reach
        ) {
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
