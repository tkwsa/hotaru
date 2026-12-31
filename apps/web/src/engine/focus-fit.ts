import type { Bounds } from "./camera.ts";
import { freeAreas, largestFor } from "./free-area.ts";
import { nodeBounds } from "./node-bounds.ts";
import { fitAround, isHidden } from "./panel-covers.ts";
import { MIN_READABLE_SCALE, type ViewCamera } from "./view-camera.ts";

/** 寄るときの大きさの上限 */
const FOCUS_MAX_SCALE = 1;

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

/**
 * 空いている所に、先頭のノードから、読める大きさで入るだけを収める
 * @returns 収めたノードの数
 */
function fitFirst(camera: ViewCamera, nodes: readonly Bounds[], panels: readonly Bounds[]): number {
  const area = largestFor({ minX: 0, minY: 0, maxX: 0, maxY: 0 }, freeAreas(camera.screen, panels));
  if (area === undefined) {
    return 0;
  }
  let fitting: Bounds | undefined;
  let count = 0;
  for (const node of nodes) {
    const next = nodeBounds(fitting === undefined ? [node] : [fitting, node]) ?? node;
    camera.fit(next, area, FOCUS_MAX_SCALE);
    if (camera.scale >= MIN_READABLE_SCALE) {
      fitting = next;
      count += 1;
    }
  }
  if (fitting !== undefined) {
    camera.fit(fitting, area, FOCUS_MAX_SCALE);
  }
  return count;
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
