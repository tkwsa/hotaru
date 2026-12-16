import type { Point } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import type { NodeView } from "./node.ts";

/** ノードの大きさも含めて、positions のノード全体を囲む範囲。ノードが無ければ undefined */
export function nodeBounds(
  positions: ReadonlyMap<string, Point>,
  nodeViews: ReadonlyMap<string, NodeView>,
): Bounds | undefined {
  const bounds: Bounds = {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  };
  for (const [id, point] of positions) {
    const view = nodeViews.get(id);
    if (view === undefined) {
      continue;
    }
    bounds.minX = Math.min(bounds.minX, point.x - view.width / 2);
    bounds.minY = Math.min(bounds.minY, point.y - view.height / 2);
    bounds.maxX = Math.max(bounds.maxX, point.x + view.width / 2);
    bounds.maxY = Math.max(bounds.maxY, point.y + view.height / 2);
  }
  return Number.isFinite(bounds.minX) ? bounds : undefined;
}
