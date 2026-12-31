import type { Point } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import type { NodeView } from "./node.ts";

/** positions のノードが占める範囲。描いていないノードは含めない */
export function nodeBoxes(
  positions: ReadonlyMap<string, Point>,
  nodeViews: ReadonlyMap<string, Pick<NodeView, "width" | "height">>,
): Map<string, Bounds> {
  const boxes = new Map<string, Bounds>();
  for (const [id, { x, y }] of positions) {
    const view = nodeViews.get(id);
    if (view !== undefined) {
      const { width, height } = view;
      const box = { minX: x - width / 2, minY: y - height / 2 };
      boxes.set(id, { ...box, maxX: box.minX + width, maxY: box.minY + height });
    }
  }
  return boxes;
}

/** boxes 全体を囲む範囲。ノードが無ければ undefined */
export function nodeBounds(boxes: readonly Bounds[]): Bounds | undefined {
  const [first, ...others] = boxes;
  if (first === undefined) {
    return undefined;
  }
  const bounds = { ...first };
  for (const box of others) {
    bounds.minX = Math.min(bounds.minX, box.minX);
    bounds.minY = Math.min(bounds.minY, box.minY);
    bounds.maxX = Math.max(bounds.maxX, box.maxX);
    bounds.maxY = Math.max(bounds.maxY, box.maxY);
  }
  return bounds;
}
