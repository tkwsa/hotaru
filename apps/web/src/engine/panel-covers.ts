import type { Bounds, Viewport } from "./camera.ts";
import { freeAreas, largestFor, overlaps, wholeArea } from "./free-area.ts";
import type { ViewCamera } from "./view-camera.ts";

/** パネルを避けるために縮めてよい限度。これより小さいと、ノードの名前が読みにくい */
const AVOIDING_MIN_SCALE = 0.6;
/** 見える所へ動かしたノードと、パネルや画面の端とのあいだ */
const MARGIN = 12;

/** 画面での範囲 shown の一部でも、画面の外か covers の下にあるか */
export function isHidden(shown: Bounds, screen: Viewport, covers: readonly Bounds[]): boolean {
  const isInside =
    shown.minX >= 0 && shown.minY >= 0 && shown.maxX <= screen.width && shown.maxY <= screen.height;
  return !isInside || covers.some(overlaps.bind(undefined, shown));
}

export function withMargin({ minX, minY, maxX, maxY }: Bounds): Bounds {
  return { minX: minX - MARGIN, minY: minY - MARGIN, maxX: maxX + MARGIN, maxY: maxY + MARGIN };
}

/**
 * bounds 全体を画面に収める。covers に隠れるノード（boxes）があれば、空いている所に収める。
 * ただし、名前が読めないほど小さくなるなら避けない
 */
export function fitAround(
  camera: ViewCamera,
  bounds: Bounds,
  boxes: readonly Bounds[],
  covers: readonly Bounds[],
): void {
  const whole = wholeArea(camera.screen);
  camera.fit(bounds, whole);
  function isBoxHidden(box: Bounds): boolean {
    return isHidden(camera.toScreen(box), camera.screen, covers);
  }
  if (!boxes.some(isBoxHidden)) {
    return;
  }
  let best: Bounds | undefined;
  let bestScale = AVOIDING_MIN_SCALE;
  for (const area of freeAreas(camera.screen, covers)) {
    camera.fit(bounds, area);
    // 同じ大きさで出せるなら、広いほうに置く
    const isRoomier = best === undefined || largestFor(best, [area]) !== undefined;
    if (camera.scale > bestScale || (camera.scale === bestScale && isRoomier)) {
      best = area;
      bestScale = camera.scale;
    }
  }
  camera.fit(bounds, best ?? whole);
}
