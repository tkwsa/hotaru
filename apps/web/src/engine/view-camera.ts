import type { Container } from "pixi.js";
import type { Point } from "../model/topology.ts";
import { type Bounds, Camera, type Viewport } from "./camera.ts";
import { fitPadding } from "./layout-direction.ts";
import type { PinchChange } from "./pinch-gesture.ts";
import { wheelZoomFactor } from "./wheel-zoom.ts";

const FIT_MAX_SCALE = 1.25;
/** これより小さいと、ノードの名前が読みにくい */
export const MIN_READABLE_SCALE = 0.6;

/**
 * Camera を world コンテナに反映する。利用者がズーム・パンするまでは全体表示を自動で保つ。
 * world が見えないあいだ（配置を待つあいだ）は、利用者のズーム・パンを受けない。
 * screen は PixiJS の app.screen で、リサイズ時にその場で書き換わる。
 */
export class ViewCamera {
  /** 利用者がズーム・パンしたら true。全体表示に戻すと false */
  movedByUser = false;
  /** 探したノードを中央に出したままなら true。利用者が動かすと false */
  isCentered = false;
  private readonly camera = new Camera();
  readonly screen: Viewport;
  private readonly world: Container;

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

  /** ワールド座標の範囲を、画面座標にする */
  toScreen(bounds: Bounds): Bounds {
    return this.camera.boundsToScreen(bounds);
  }

  /** bounds 全体を、画面の area に収める */
  fit(bounds: Bounds, area: Bounds, maxScale = FIT_MAX_SCALE): void {
    this.camera.fit(bounds, area, fitPadding(this.screen), maxScale);
    this.apply();
  }

  /** 探したノードを中央に出している表示をやめて、全体表示に戻せるようにする */
  stopCentering(): void {
    this.movedByUser &&= !this.isCentered;
    this.isCentered = false;
  }

  /** bounds を area の中央に、scale の大きさで出す。全体表示には自動で戻さない */
  centerOn(bounds: Bounds, area: Bounds, scale: number): void {
    this.camera.scale = scale;
    this.camera.centerOn(bounds, area);
    this.keepMoved();
  }

  /** 利用者の操作とはみなさずに動かす */
  shift({ x, y }: Point): void {
    this.camera.panBy(x, y);
    this.apply();
  }

  panBy(dx: number, dy: number): void {
    this.zoomByPinch({ center: { x: 0, y: 0 }, move: { x: dx, y: dy }, factor: 1 });
  }

  zoomByWheel(event: WheelEvent): void {
    const center = { x: event.offsetX, y: event.offsetY };
    this.zoomByPinch({ center, move: { x: 0, y: 0 }, factor: wheelZoomFactor(event) });
  }

  zoomByPinch({ center, move, factor }: PinchChange): void {
    if (!this.world.visible) {
      return;
    }
    this.camera.panBy(move.x, move.y);
    this.camera.zoomAt(center, factor);
    this.isCentered = false;
    this.keepMoved();
  }

  /** 画面サイズが変わったとき、利用者が見ていた場所を画面中央に保つ */
  keepCenter(oldSize: Viewport, newSize: Viewport): void {
    this.camera.panBy((newSize.width - oldSize.width) / 2, (newSize.height - oldSize.height) / 2);
    this.apply();
  }

  /** 利用者の操作を反映し、全体表示に自動で戻さないようにする */
  private keepMoved(): void {
    this.apply();
    this.movedByUser = true;
  }

  private apply(): void {
    this.world.position.set(this.camera.x, this.camera.y);
    this.world.scale.set(this.camera.scale);
  }
}
