import type { Point } from "../model/topology.ts";

/**
 * 接続線の折れ点 1 つ。両端のノードに対する相対位置で持つ。
 * t は始点から終点へ向かう割合、n はその向きに垂直なずれ（ワールド座標の長さ）。
 * 相対で持つので、ノードがアニメーションやドラッグで動いても線が付いてくる。
 */
export type Bend = { t: number; n: number };

/** 始点と終点の間にある折れ点。空なら直線 */
export type EdgeRoute = readonly Bend[];

export const STRAIGHT: EdgeRoute = [];

/** ELK が返した折れ点（ワールド座標）を、両端のノード中心に対する相対位置にする */
export function bendsBetween(from: Point, to: Point, points: readonly Point[]): Bend[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return [];
  }
  const bends: Bend[] = [];
  for (const point of points) {
    const rx = point.x - from.x;
    const ry = point.y - from.y;
    bends.push({ t: (rx * dx + ry * dy) / (length * length), n: (ry * dx - rx * dy) / length });
  }
  return bends;
}

/** 折れ点のワールド座標を out に書く。from と to はノードの中心 */
export function bendAt(from: Point, to: Point, bend: Bend, out: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  out.x = from.x + dx * bend.t - (dy / length) * bend.n;
  out.y = from.y + dy * bend.t + (dx / length) * bend.n;
  return out;
}
