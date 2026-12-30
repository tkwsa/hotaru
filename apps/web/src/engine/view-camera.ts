import type { Container } from "pixi.js";
import type { Point } from "../model/topology.ts";
import { type Bounds, Camera, type Viewport } from "./camera.ts";
import { fitPadding } from "./layout-direction.ts";
import type { PinchChange } from "./pinch-gesture.ts";

const FIT_MAX_SCALE = 1.25;
const WHEEL_ZOOM_SENSITIVITY = 0.0015;
const WHEEL_LINE_HEIGHT = 16;

/**
 * Camera を world コンテナに反映する。利用者がズーム・パンするまでは全体表示を自動で保つ。
 * world が見えないあいだ（配置を待つあいだ）は、利用者のズーム・パンを受けない。
 * screen は PixiJS の app.screen で、リサイズ時にその場で書き換わる。
 */
export class ViewCamera {
  /** 利用者がズーム・パンしたら true。全体表示に戻すと false */
  movedByUser = false;
  private readonly camera = new Camera();
  private readonly world: Container;
  private readonly screen: Viewport;

  constructor(world: Container, screen: Viewport) {
    this.world = world;
    this.screen = screen;
  }

  get scale(): number {
    return this.camera.scale;
  }

  screenToWorld(point: Point): Point {
    return this.camera.screenToWorld(point);
  }

  /** bounds が無い（ノードが無い）ときは何もしない */
  fit(bounds: Bounds | undefined): void {
    if (bounds === undefined) {
      return;
    }
    this.camera.fit(bounds, this.screen, fitPadding(this.screen), FIT_MAX_SCALE);
    this.apply();
  }

  /** 利用者がズーム・パンしていなければ、bounds 全体が収まる表示に合わせる */
  follow(bounds: Bounds | undefined): void {
    if (!this.movedByUser) {
      this.fit(bounds);
    }
  }

  /** 利用者のズーム・パンを解除して、bounds 全体が収まる表示に戻す */
  refit(bounds: Bounds | undefined): void {
    this.movedByUser = false;
    this.fit(bounds);
  }

  panBy(dx: number, dy: number): void {
    if (!this.world.visible) {
      return;
    }
    this.camera.panBy(dx, dy);
    this.apply();
    this.movedByUser = true;
  }

  zoomByWheel(event: WheelEvent): void {
    if (!this.world.visible) {
      return;
    }
    const deltaY =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? event.deltaY * WHEEL_LINE_HEIGHT
        : event.deltaY;
    this.camera.zoomAt(
      { x: event.offsetX, y: event.offsetY },
      Math.exp(-deltaY * WHEEL_ZOOM_SENSITIVITY),
    );
    this.apply();
    this.movedByUser = true;
  }

  zoomByPinch({ center, move, factor }: PinchChange): void {
    if (!this.world.visible) {
      return;
    }
    this.camera.panBy(move.x, move.y);
    this.camera.zoomAt(center, factor);
    this.apply();
    this.movedByUser = true;
  }

  /** 画面サイズが変わったとき、利用者が見ていた場所を画面中央に保つ */
  keepCenter(oldSize: Viewport, newSize: Viewport): void {
    this.camera.panBy((newSize.width - oldSize.width) / 2, (newSize.height - oldSize.height) / 2);
    this.apply();
  }

  private apply(): void {
    this.world.position.set(this.camera.x, this.camera.y);
    this.world.scale.set(this.camera.scale);
  }
}
