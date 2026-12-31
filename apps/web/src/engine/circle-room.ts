import type { Point } from "../model/topology.ts";
import type { LayoutNode } from "./layout.ts";

/** ノードどうしの間隔 */
const NODE_GAP = 48;
/** 両隣を結ぶ線とノードの間隔 */
const LINE_GAP = 24;

export type Placed = { point: Point; node: LayoutNode };

/** ノードどうしが重ならないか。名前の長さで幅が違うので、隣だけでなく全部の組を見る */
export function isApart(placed: readonly Placed[]): boolean {
  for (const [index, a] of placed.entries()) {
    for (let other = index + 1; other < placed.length; other++) {
      if (isTooClose(a, placed[other])) {
        return false;
      }
    }
  }
  return true;
}

/** どの線も、ほかのノードを避けて通れるか */
export function isClear(placed: readonly Placed[]): boolean {
  const count = placed.length;
  if (count < 3) {
    return true;
  }
  for (const [index, from] of placed.entries()) {
    if (isOnLine(placed[(index + 1) % count], from, placed[(index + 2) % count])) {
      return false;
    }
  }
  return true;
}

function isTooClose(a: Placed, b: Placed | undefined): boolean {
  return (
    b !== undefined &&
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
