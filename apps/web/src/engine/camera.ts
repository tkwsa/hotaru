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

  /** ワールド座標の範囲を、画面座標にする */
  boundsToScreen({ minX, minY, maxX, maxY }: Bounds): Bounds {
    const min = this.worldToScreen({ x: minX, y: minY });
    const max = this.worldToScreen({ x: maxX, y: maxY });
    return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y };
  }

  /** bounds の中心を、画面の area の中央に出す */
  centerOn(bounds: Bounds, area: Bounds): void {
    this.x = (area.minX + area.maxX - (bounds.minX + bounds.maxX) * this.scale) / 2;
    this.y = (area.minY + area.maxY - (bounds.minY + bounds.maxY) * this.scale) / 2;
  }

  /** 画面上の anchor の下にあるワールド座標を動かさずに拡大・縮小する。 */
  zoomAt(anchor: Point, factor: number): void {
    const world = this.screenToWorld(anchor);
    this.scale = clamp(this.scale * factor, MIN_SCALE, MAX_SCALE);
    this.x = anchor.x - world.x * this.scale;
    this.y = anchor.y - world.y * this.scale;
  }

  /** bounds 全体が画面の area に収まるように中央寄せする。拡大しすぎないよう maxScale で頭打ちにする。 */
  fit(bounds: Bounds, area: Bounds, padding: number, maxScale: number): void {
    const contentWidth = Math.max(1, bounds.maxX - bounds.minX);
    const contentHeight = Math.max(1, bounds.maxY - bounds.minY);
    const availableWidth = Math.max(1, area.maxX - area.minX - padding * 2);
    const availableHeight = Math.max(1, area.maxY - area.minY - padding * 2);
    this.scale = clamp(
      Math.min(availableWidth / contentWidth, availableHeight / contentHeight, maxScale),
      MIN_SCALE,
      MAX_SCALE,
    );
    this.centerOn(bounds, area);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
