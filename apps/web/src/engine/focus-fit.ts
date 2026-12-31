import type { Bounds } from "./camera.ts";
import { freeAreas, largestFor } from "./free-area.ts";
import { nodeBounds } from "./node-bounds.ts";
import { fitAround, isHidden } from "./panel-covers.ts";
import { MIN_READABLE_SCALE, type ViewCamera } from "./view-camera.ts";

/** 寄るときの大きさの上限 */
const FOCUS_MAX_SCALE = 1;

/** area に収めるノードの範囲と数 */
type Fitting = { bounds: Bounds | undefined; count: number; area: Bounds };

/** 調べているノード（nodes）を、隠れない所に収める。bounds は、それら全体の範囲 */
export function fitFocused(
  camera: ViewCamera,
  nodes: readonly Bounds[],
  bounds: Bounds,
  panels: readonly Bounds[],
): void {
  fitAround(camera, bounds, nodes, panels, FOCUS_MAX_SCALE);
  const shown = countReadable(camera, nodes, panels);
  if (shown === nodes.length || fitFirst(camera, nodes, panels) > shown) {
    return;
  }
  fitAround(camera, bounds, nodes, panels, FOCUS_MAX_SCALE);
}

/** 先頭のノードから、area に読める大きさで入るだけを選ぶ */
function takeFitting(camera: ViewCamera, nodes: readonly Bounds[], area: Bounds): Fitting {
  let bounds: Bounds | undefined;
  let count = 0;
  for (const node of nodes) {
    const next = nodeBounds(bounds === undefined ? [node] : [bounds, node]) ?? node;
    camera.fit(next, area, FOCUS_MAX_SCALE);
    if (camera.scale >= MIN_READABLE_SCALE) {
      bounds = next;
      count += 1;
    }
  }
  return { bounds, count, area };
}

/**
 * 空いている所のうち、先頭のノードからいちばん多く入る所に収める
 * @returns 収めたノードの数
 */
function fitFirst(camera: ViewCamera, nodes: readonly Bounds[], panels: readonly Bounds[]): number {
  let best: Fitting | undefined;
  for (const area of freeAreas(camera.screen, panels)) {
    const fitting = takeFitting(camera, nodes, area);
    const isRoomier = best === undefined || largestFor(best.area, [area]) !== undefined;
    const count = best?.count ?? 0;
    if (fitting.count > count || (fitting.count === count && isRoomier)) {
      best = fitting;
    }
  }
  if (best?.bounds === undefined) {
    return 0;
  }
  camera.fit(best.bounds, best.area, FOCUS_MAX_SCALE);
  return best.count;
}

/** 隠れずに、読める大きさで出ているノードの数 */
export function countReadable(
  camera: ViewCamera,
  nodes: readonly Bounds[],
  panels: readonly Bounds[],
): number {
  if (camera.scale < MIN_READABLE_SCALE) {
    return 0;
  }
  let count = 0;
  for (const node of nodes) {
    count += isHidden(camera.toScreen(node), camera.screen, panels) ? 0 : 1;
  }
  return count;
}
