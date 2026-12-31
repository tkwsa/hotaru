import type { Point } from "../model/topology.ts";
import type { Bounds, Viewport } from "./camera.ts";

export function wholeArea({ width, height }: Viewport): Bounds {
  return { minX: 0, minY: 0, maxX: width, maxY: height };
}

export function overlaps(a: Bounds, b: Bounds): boolean {
  return a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY;
}

/** 画面の中で、上に重なったパネル（covers）に隠れていない長方形をすべて返す。小さいものも含む */
export function freeAreas(viewport: Viewport, covers: readonly Bounds[]): Bounds[] {
  const xs = [0, viewport.width];
  const ys = [0, viewport.height];
  for (const { minX, minY, maxX, maxY } of covers) {
    xs.push(clamp(minX, viewport.width), clamp(maxX, viewport.width));
    ys.push(clamp(minY, viewport.height), clamp(maxY, viewport.height));
  }
  const rows = spans(ys);
  const areas: Bounds[] = [];
  for (const [minX, maxX] of spans(xs)) {
    for (const [minY, maxY] of rows) {
      const area = { minX, minY, maxX, maxY };
      if (!covers.some(overlaps.bind(undefined, area))) {
        areas.push(area);
      }
    }
  }
  return areas;
}

/**
 * box を areas のどれかに収める、いちばん短い移動。どこにも入らなければ undefined。
 * まわりのノードも見えるよう、いちばん広い area の半分より狭い所は選ばない
 */
export function shortestMoveInto(box: Bounds, areas: readonly Bounds[]): Point | undefined {
  const largest = largestFor(box, areas);
  let shortest: Point | undefined;
  for (const area of areas) {
    if (largest === undefined || !fitsIn(box, area) || sizeOf(area) < sizeOf(largest) / 2) {
      continue;
    }
    const move = {
      x: Math.max(0, area.minX - box.minX) + Math.min(0, area.maxX - box.maxX),
      y: Math.max(0, area.minY - box.minY) + Math.min(0, area.maxY - box.maxY),
    };
    if (shortest === undefined || lengthOf(move) < lengthOf(shortest)) {
      shortest = move;
    }
  }
  return shortest;
}

/** box が入る areas のうち、いちばん広いもの */
export function largestFor(box: Bounds, areas: readonly Bounds[]): Bounds | undefined {
  let largest: Bounds | undefined;
  for (const area of areas) {
    if (fitsIn(box, area) && (largest === undefined || sizeOf(area) > sizeOf(largest))) {
      largest = area;
    }
  }
  return largest;
}

function fitsIn(box: Bounds, area: Bounds): boolean {
  return (
    box.maxX - box.minX <= area.maxX - area.minX && box.maxY - box.minY <= area.maxY - area.minY
  );
}

function sizeOf({ minX, minY, maxX, maxY }: Bounds): number {
  return (maxX - minX) * (maxY - minY);
}

function lengthOf({ x, y }: Point): number {
  return Math.hypot(x, y);
}

function clamp(value: number, max: number): number {
  return Math.min(max, Math.max(0, value));
}

/** edges から作れる、長さのある区間をすべて返す */
function spans(edges: readonly number[]): [number, number][] {
  const result: [number, number][] = [];
  for (const start of new Set(edges)) {
    for (const end of new Set(edges)) {
      if (start < end) {
        result.push([start, end]);
      }
    }
  }
  return result;
}
