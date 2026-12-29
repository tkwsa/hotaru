import type { Container, FederatedPointerEvent } from "pixi.js";
import { PinchGesture } from "./pinch-gesture.ts";
import type { ViewCamera } from "./view-camera.ts";

/** stage で受けた 2 本の指の動きで、画面を拡大・縮小する */
export class PinchInput {
  private readonly pinch = new PinchGesture();
  private readonly camera: ViewCamera;
  private readonly onStart: () => void;

  /** onStart は 2 本目の指が触れたときに呼ぶ。1 本目で始めた操作をやめるのに使う */
  constructor(stage: Container, camera: ViewCamera, onStart: () => void) {
    this.camera = camera;
    this.onStart = onStart;
    stage.on("pointerdown", this.onDown, this);
    stage.on("globalpointermove", this.onMove, this);
    stage.on("pointerup", this.onUp, this);
    stage.on("pointerupoutside", this.onUp, this);
  }

  get active(): boolean {
    return this.pinch.active;
  }

  private onDown(event: FederatedPointerEvent): void {
    this.pinch.press(event);
    if (this.pinch.active) {
      this.onStart();
    }
  }

  private onMove(event: FederatedPointerEvent): void {
    const change = this.pinch.moveTo(event);
    if (change !== undefined) {
      this.camera.zoomByPinch(change);
    }
  }

  private onUp(event: FederatedPointerEvent): void {
    this.pinch.release(event.pointerId);
  }
}
