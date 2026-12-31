import type { Point } from "../model/topology.ts";

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };
export type Viewport = { width: number; height: number };

export const MIN_SCALE = 0.2;
export const MAX_SCALE = 4;

/**
 * ワールド座標と画面座標の変換を受け持つ。画面座標 = ワールド座標 × scale + (x, y)。
 * PixiJS には依存せず、renderer が world コンテナに position / scale として反映する。
 */
export class Camera {
  x = 0;
  y = 0;
  scale = 1;

  worldToScreen(point: Point): Point {
    return { x: point.x * this.scale + this.x, y: point.y * this.scale + this.y };
  }

  screenToWorld(point: Point): Point {
    return { x: (point.x - this.x) / this.scale, y: (point.y - this.y) / this.scale };
  }

  panBy(dx: number, dy: number): void {
    this.x += dx;
    this.y += dy;
  }

  /** point を viewport の中央に出す。minScale より縮んでいれば、そこまで拡大する */
  centerOn(point: Point, viewport: Viewport, minScale: number): void {
    this.scale = Math.max(this.scale, minScale);
    this.x = viewport.width / 2 - point.x * this.scale;
    this.y = viewport.height / 2 - point.y * this.scale;
  }

  /** 画面上の anchor の下にあるワールド座標を動かさずに拡大・縮小する。 */
  zoomAt(anchor: Point, factor: number): void {
    const world = this.screenToWorld(anchor);
    this.scale = clamp(this.scale * factor, MIN_SCALE, MAX_SCALE);
    this.x = anchor.x - world.x * this.scale;
    this.y = anchor.y - world.y * this.scale;
  }

  /** bounds 全体が viewport に収まるように中央寄せする。拡大しすぎないよう maxScale で頭打ちにする。 */
  fit(bounds: Bounds, viewport: Viewport, padding: number, maxScale: number): void {
    const contentWidth = Math.max(1, bounds.maxX - bounds.minX);
    const contentHeight = Math.max(1, bounds.maxY - bounds.minY);
    const availableWidth = Math.max(1, viewport.width - padding * 2);
    const availableHeight = Math.max(1, viewport.height - padding * 2);
    this.scale = clamp(
      Math.min(availableWidth / contentWidth, availableHeight / contentHeight, maxScale),
      MIN_SCALE,
      MAX_SCALE,
    );
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    this.x = viewport.width / 2 - centerX * this.scale;
    this.y = viewport.height / 2 - centerY * this.scale;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
