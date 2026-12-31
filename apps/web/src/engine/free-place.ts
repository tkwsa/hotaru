import type { Point, TopologyEdge } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import type { LayoutDirection } from "./layout-direction.ts";

type Size = { width: number; height: number };

/** 相手のノードとの間隔と、仮置きどうしの間隔 */
const GAP_ALONG = 60;
const GAP_ACROSS = 24;
/** 空きを探す回数の上限。これだけ埋まっていたら、重なるのを許す */
const MAX_TRIES = 100;

/**
 * 通信から初めて見えたノードを、配置が決まるまで置いておく場所（中心）。
 * 呼び出し元なら相手の手前、呼ばれ側なら先に置く。ふさがっていれば、横にずらして空きを探す。
 * boxes は、ほかのノードが占める範囲。
 */
export function startNextTo(
  boxes: ReadonlyMap<string, Bounds>,
  route: TopologyEdge,
  id: string,
  direction: LayoutDirection,
  size: Size,
): Point {
  const isSource = id === route.source;
  const neighbor = boxes.get(isSource ? route.target : route.source);
  const start = neighbor ? beside(neighbor, size, isSource ? -1 : 1, direction) : { x: 0, y: 0 };
  const taken = [...boxes.values()];
  let place = start;
  for (let i = 0; i < MAX_TRIES; i++) {
    // 0, 1, -1, 2, -2, … の順に、相手に近いほうから試す
    const steps = i % 2 === 0 ? -i / 2 : (i + 1) / 2;
    place =
      direction === "RIGHT"
        ? { x: start.x, y: start.y + steps * (size.height + GAP_ACROSS) }
        : { x: start.x + steps * (size.width + GAP_ACROSS), y: start.y };
    if (!taken.some(overlaps.bind(undefined, place, size))) {
      break;
    }
  }
  return place;
}

/** box の手前（side が -1）か先（1）に、間隔を空けて並べた中心 */
function beside(box: Bounds, size: Size, side: number, direction: LayoutDirection): Point {
  const x = (box.minX + box.maxX) / 2;
  const y = (box.minY + box.maxY) / 2;
  return direction === "RIGHT"
    ? { x: x + side * ((box.maxX - box.minX + size.width) / 2 + GAP_ALONG), y }
    : { x, y: y + side * ((box.maxY - box.minY + size.height) / 2 + GAP_ALONG) };
}

function overlaps({ x, y }: Point, { width, height }: Size, box: Bounds): boolean {
  return (
    x + width / 2 > box.minX &&
    x - width / 2 < box.maxX &&
    y + height / 2 > box.minY &&
    y - height / 2 < box.maxY
  );
}
