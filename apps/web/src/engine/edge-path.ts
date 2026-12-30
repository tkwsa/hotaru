import type { Point } from "../model/topology.ts";
import { borderPoint, type EdgeEnd } from "./node-border.ts";

/**
 * 接続線の折れ点 1 つ。両端のノードに対する相対位置で持つ。
 * t は始点から終点へ向かう割合、n はその向きに垂直なずれ（ワールド座標の長さ）。
 * 相対で持つので、ノードがアニメーションやドラッグで動いても線が付いてくる。
 */
export type Bend = { t: number; n: number };

/** 始点と終点の間にある折れ点。空なら直線 */
export type EdgeRoute = readonly Bend[];

export const STRAIGHT: EdgeRoute = [];

/** 描く線・光の玉・当たり判定が共有する経路。折れ点はノードの中心から測り、線は外周から外周まで引く */
export type EdgePath = { from: EdgeEnd; to: EdgeEnd; route: EdgeRoute };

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

function bendAt(from: Point, to: Point, bend: Bend, out: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  out.x = from.x + dx * bend.t - (dy / length) * bend.n;
  out.y = from.y + dy * bend.t + (dx / length) * bend.n;
  return out;
}

// 毎フレーム全粒子で呼ぶので、頂点の計算に使う座標は使い回す
const toward: Point = { x: 0, y: 0 };
const start: Point = { x: 0, y: 0 };
const end: Point = { x: 0, y: 0 };

/** 経路の index 番目の頂点を out に書く。0 が始点、route.length + 1 が終点 */
export function vertexAt({ from, to, route }: EdgePath, index: number, out: Point): Point {
  const isStart = index === 0;
  const bend = isStart ? undefined : route[index - 1];
  if (bend !== undefined) {
    return bendAt(from.center, to.center, bend, out);
  }
  const next = isStart ? route[0] : route.at(-1);
  const [here, there] = isStart ? [from, to] : [to, from];
  const neighbor = next === undefined ? there.center : bendAt(from.center, to.center, next, toward);
  return borderPoint(here, neighbor, out);
}

/** 経路の長さ */
export function pathLength(path: EdgePath): number {
  let total = 0;
  vertexAt(path, 0, start);
  for (let i = 1; i <= path.route.length + 1; i++) {
    vertexAt(path, i, end);
    total += Math.hypot(end.x - start.x, end.y - start.y);
    start.x = end.x;
    start.y = end.y;
  }
  return total;
}

/** 経路に沿って fraction（0〜1）だけ進んだ位置を out に書く */
export function pointAlong(path: EdgePath, fraction: number, out: Point): void {
  const last = path.route.length + 1;
  let remaining = pathLength(path) * fraction;
  vertexAt(path, 0, start);
  for (let i = 1; i <= last; i++) {
    vertexAt(path, i, end);
    const segment = Math.hypot(end.x - start.x, end.y - start.y);
    if (remaining <= segment || i === last) {
      const ratio = segment === 0 ? 0 : Math.min(1, remaining / segment);
      out.x = start.x + (end.x - start.x) * ratio;
      out.y = start.y + (end.y - start.y) * ratio;
      return;
    }
    remaining -= segment;
    start.x = end.x;
    start.y = end.y;
  }
}
