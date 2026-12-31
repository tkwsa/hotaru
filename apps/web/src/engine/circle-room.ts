import type { Point } from "../model/topology.ts";
import type { LayoutNode } from "./layout.ts";

/** ノードどうしの間隔 */
const NODE_GAP = 48;
/** 両隣を結ぶ線とノードの間隔 */
const LINE_GAP = 24;
/** これより多いと、線を避けきるには円が大きくなりすぎて名前が読めない */
const MAX_CLEAR_NODES = 12;

export type Placed = { point: Point; node: LayoutNode };

/** ノードどうしが重ならず、数が少なければ線もノードを避けて通れるか */
export function hasRoom(placed: readonly Placed[]): boolean {
  const count = placed.length;
  for (const [index, here] of placed.entries()) {
    const next = placed[(index + 1) % count];
    const afterNext = placed[(index + 2) % count];
    if (isTooClose(here, next) || isTooClose(here, afterNext)) {
      return false;
    }
    if (count >= 3 && count <= MAX_CLEAR_NODES && isOnLine(next, here, afterNext)) {
      return false;
    }
  }
  return true;
}

function isTooClose(a: Placed, b: Placed | undefined): boolean {
  return (
    b !== undefined &&
    a !== b &&
    Math.abs(a.point.x - b.point.x) < (a.node.width + b.node.width) / 2 + NODE_GAP &&
    Math.abs(a.point.y - b.point.y) < (a.node.height + b.node.height) / 2 + NODE_GAP
  );
}

/** 両隣を結ぶ線が middle に掛かるか。ほかの線は必ずこれより内側を通るので、これだけ見ればよい */
function isOnLine(middle: Placed | undefined, from: Placed, to: Placed | undefined): boolean {
  if (middle === undefined || to === undefined) {
    return false;
  }
  const dx = to.point.x - from.point.x;
  const dy = to.point.y - from.point.y;
  const length = Math.hypot(dx, dy);
  const { x, y } = middle.point;
  const distance = Math.abs((x - from.point.x) * dy - (y - from.point.y) * dx) / length;
  const reach = (middle.node.width * Math.abs(dy) + middle.node.height * Math.abs(dx)) / 2 / length;
  return distance < reach + LINE_GAP;
}
