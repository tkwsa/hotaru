import type { Point } from "../model/topology.ts";

/** ノードの形。角丸の四角形 */
export type NodeShape = { width: number; height: number; radius: number };

/** 線の端にあるノード。center はノードの座標そのものを共有し、ノードが動けば線も付いてくる */
export type EdgeEnd = { center: Point; shape: NodeShape };

/**
 * ノードの中心から toward へ向かう線が、ノードの外周と交わる点を out に書く。
 * toward がノードの中にあるとき（ノードどうしを重ねたとき）は、線がノードに隠れるので中心を返す。
 */
export function borderPoint({ center, shape }: EdgeEnd, toward: Point, out: Point): Point {
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  const ratio = borderRatio(Math.abs(dx), Math.abs(dy), shape);
  const scale = ratio < 1 ? ratio : 0;
  out.x = center.x + dx * scale;
  out.y = center.y + dy * scale;
  return out;
}

/** point がノードの中にあるか */
export function covers({ center, shape }: EdgeEnd, point: Point): boolean {
  return (
    Math.abs(point.x - center.x) < shape.width / 2 &&
    Math.abs(point.y - center.y) < shape.height / 2
  );
}

/** 中心から (dx, dy) へ向かう線が外周と交わるまでの割合。dx と dy は 0 以上 */
function borderRatio(dx: number, dy: number, { width, height, radius }: NodeShape): number {
  const straight = Math.min(width / 2 / dx, height / 2 / dy);
  // 角丸の円の中心。直線の辺を延長した角より内側を通るので、角の範囲なら円との交点を使う
  const cornerX = width / 2 - radius;
  const cornerY = height / 2 - radius;
  if (!(dx * straight > cornerX && dy * straight > cornerY)) {
    return straight;
  }
  const a = dx * dx + dy * dy;
  const b = dx * cornerX + dy * cornerY;
  const c = cornerX * cornerX + cornerY * cornerY - radius * radius;
  return (b + Math.sqrt(Math.max(0, b * b - a * c))) / a;
}
