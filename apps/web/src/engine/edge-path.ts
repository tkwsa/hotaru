import { edgeKey, type Point } from "../model/topology.ts";

/**
 * 接続線の折れ点 1 つ。両端のノードに対する相対位置で持つ。
 * t は始点から終点へ向かう割合、n はその向きに垂直なずれ（ワールド座標の長さ）。
 * 相対で持つので、ノードがアニメーションやドラッグで動いても線が付いてくる。
 */
export type Bend = { t: number; n: number };

/** 始点と終点の間にある折れ点。空なら直線 */
export type EdgeRoute = readonly Bend[];

export const STRAIGHT: EdgeRoute = [];

/** source → target の線の経路。折れ点が無ければ直線 */
export function routeOf(
  routes: ReadonlyMap<string, EdgeRoute>,
  source: string,
  target: string,
): EdgeRoute {
  return routes.get(edgeKey(source, target)) ?? STRAIGHT;
}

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

/** 経路の index 番目の頂点を out に書く。0 が始点、route.length + 1 が終点 */
export function vertexAt(
  from: Point,
  to: Point,
  route: EdgeRoute,
  index: number,
  out: Point,
): Point {
  const bend = index === 0 ? undefined : route[index - 1];
  if (bend === undefined) {
    out.x = index === 0 ? from.x : to.x;
    out.y = index === 0 ? from.y : to.y;
    return out;
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  out.x = from.x + dx * bend.t - (dy / length) * bend.n;
  out.y = from.y + dy * bend.t + (dx / length) * bend.n;
  return out;
}

// 毎フレーム全粒子で呼ぶので、頂点の計算に使う座標は使い回す
const start: Point = { x: 0, y: 0 };
const end: Point = { x: 0, y: 0 };

/** 経路の長さ */
export function pathLength(from: Point, to: Point, route: EdgeRoute): number {
  let total = 0;
  vertexAt(from, to, route, 0, start);
  for (let i = 1; i <= route.length + 1; i++) {
    vertexAt(from, to, route, i, end);
    total += Math.hypot(end.x - start.x, end.y - start.y);
    start.x = end.x;
    start.y = end.y;
  }
  return total;
}

/** 経路に沿って fraction（0〜1）だけ進んだ位置を out に書く */
export function pointAlong(
  from: Point,
  to: Point,
  route: EdgeRoute,
  fraction: number,
  out: Point,
): void {
  let remaining = pathLength(from, to, route) * fraction;
  vertexAt(from, to, route, 0, start);
  for (let i = 1; i <= route.length + 1; i++) {
    vertexAt(from, to, route, i, end);
    const segment = Math.hypot(end.x - start.x, end.y - start.y);
    if (remaining <= segment || i === route.length + 1) {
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
