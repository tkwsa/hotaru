import type { Point } from "../model/topology.ts";
import { bendAt, type EdgeRoute } from "./bend.ts";
import { borderPoint, covers, type EdgeEnd } from "./node-border.ts";

/** 描く線・光の玉・当たり判定が共有する経路。折れ点はノードの中心から測り、線は外周から外周まで引く */
export type EdgePath = { from: EdgeEnd; to: EdgeEnd; route: EdgeRoute };

// 毎フレーム全粒子で呼ぶので、頂点の計算に使う座標は使い回す
const toward: Point = { x: 0, y: 0 };
const start: Point = { x: 0, y: 0 };
const end: Point = { x: 0, y: 0 };

/**
 * 線がノードの外周から出る（入る）点。ノードを近づけると折れ点がノードの中に入ることがあるので、
 * 外にあるいちばん近い折れ点から引く
 */
function portAt({ from, to, route }: EdgePath, isStart: boolean, out: Point): Point {
  const here = isStart ? from : to;
  for (let i = 0; i < route.length; i++) {
    const bend = route[isStart ? i : route.length - 1 - i];
    if (bend !== undefined && !covers(here, bendAt(from.center, to.center, bend, toward))) {
      return borderPoint(here, toward, out);
    }
  }
  return borderPoint(here, isStart ? to.center : from.center, out);
}

/** 経路の index 番目の頂点を out に書く。0 が始点、route.length + 1 が終点。ノードの中の折れ点は外周に寄せる */
export function vertexAt(path: EdgePath, index: number, out: Point): Point {
  const { from, to, route } = path;
  const bend = index === 0 ? undefined : route[index - 1];
  if (bend === undefined) {
    return portAt(path, index === 0, out);
  }
  bendAt(from.center, to.center, bend, out);
  if (covers(from, out)) {
    return portAt(path, true, out);
  }
  return covers(to, out) ? portAt(path, false, out) : out;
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
  if (last === 1) {
    vertexAt(path, 0, start);
    vertexAt(path, last, end);
    out.x = start.x + (end.x - start.x) * fraction;
    out.y = start.y + (end.y - start.y) * fraction;
    return;
  }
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
