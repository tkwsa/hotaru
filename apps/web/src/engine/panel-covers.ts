import type { Bounds, Viewport } from "./camera.ts";
import { freeAreas, largestFor, overlaps, shortestMoveInto, wholeArea } from "./free-area.ts";
import { MIN_READABLE_SCALE, type ViewCamera } from "./view-camera.ts";

/** 探したノードを出す大きさ */
const FOUND_SCALE = 1;
/** 見える所へ動かしたノードと、パネルや画面の端とのあいだ */
const MARGIN = 12;

/** 図の上に重なっているパネルの範囲（画面座標） */
export type Covers = {
  /** いつも出ている左上のパネル */
  fixed: () => Bounds[];
  /** 選んだものの詳細や障害の知らせも含めた、すべて */
  all: () => Bounds[];
};

/** 画面での範囲 shown の一部でも、画面の外か covers の下にあるか */
export function isHidden(shown: Bounds, screen: Viewport, covers: readonly Bounds[]): boolean {
  const isInside =
    shown.minX >= 0 && shown.minY >= 0 && shown.maxX <= screen.width && shown.maxY <= screen.height;
  return !isInside || covers.some(overlaps.bind(undefined, shown));
}

/** 画面での大きさ */
function scaled({ minX, minY, maxX, maxY }: Bounds, scale: number): Bounds {
  return { minX: minX * scale, minY: minY * scale, maxX: maxX * scale, maxY: maxY * scale };
}

function withMargin({ minX, minY, maxX, maxY }: Bounds): Bounds {
  return { minX: minX - MARGIN, minY: minY - MARGIN, maxX: maxX + MARGIN, maxY: maxY + MARGIN };
}

/** box（ノード）が隠れていれば、見える所まで最短で動かす。空きが無ければ動かさない */
export function revealIn(camera: ViewCamera, box: Bounds, covers: readonly Bounds[]): void {
  const shown = camera.toScreen(box);
  if (!isHidden(shown, camera.screen, covers)) {
    return;
  }
  const move = shortestMoveInto(withMargin(shown), freeAreas(camera.screen, covers));
  if (move !== undefined) {
    camera.shift(move);
  }
}

/**
 * box（ノード）を、見えている範囲の中央に出す。今の大きさで入らなければ、名前が読める限度まで縮める。
 * @returns 出せる空きが無くて動かさなかったら false
 */
export function centerIn(camera: ViewCamera, box: Bounds, covers: readonly Bounds[]): boolean {
  const areas = freeAreas(camera.screen, covers);
  for (const scale of [Math.max(camera.scale, FOUND_SCALE), FOUND_SCALE, MIN_READABLE_SCALE]) {
    const area = largestFor(withMargin(scaled(box, scale)), areas);
    if (area !== undefined) {
      camera.centerOn(box, area, scale);
      return true;
    }
  }
  return false;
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
  maxScale?: number,
): void {
  const whole = wholeArea(camera.screen);
  camera.fit(bounds, whole, maxScale);
  function isBoxHidden(box: Bounds): boolean {
    return isHidden(camera.toScreen(box), camera.screen, covers);
  }
  if (!boxes.some(isBoxHidden)) {
    return;
  }
  let best: Bounds | undefined;
  let bestScale = MIN_READABLE_SCALE;
  for (const area of freeAreas(camera.screen, covers)) {
    camera.fit(bounds, area, maxScale);
    // 同じ大きさで出せるなら、広いほうに置く
    const isRoomier = best === undefined || largestFor(best, [area]) !== undefined;
    if (camera.scale > bestScale || (camera.scale === bestScale && isRoomier)) {
      best = area;
      bestScale = camera.scale;
    }
  }
  camera.fit(bounds, best ?? whole, maxScale);
}
