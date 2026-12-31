import type { Container, FederatedPointerEvent, Rectangle } from "pixi.js";
import type { Selection } from "../model/selection.ts";
import { ClickFilter } from "./click-filter.ts";
import { DragGesture, dragNodeTo, grabNodeAt, type NodeGrab } from "./drag-gesture.ts";
import { selectionAt } from "./hit-test.ts";
import type { LayoutScheduler } from "./layout-scheduler.ts";
import { PinchInput } from "./pinch-input.ts";
import type { Scene } from "./scene.ts";
import type { ViewCamera } from "./view-camera.ts";

const EDGE_HIT_TOLERANCE_PX = 8;

type InputParts = {
  scene: Scene;
  camera: ViewCamera;
  layout: LayoutScheduler;
  onSelect: (selection: Selection | undefined) => void;
};

/**
 * stage で受けたポインター操作を、ノードのドラッグ・画面のパン・クリックでの選択に振り分ける。
 * 入力は stage で受ける（hitArea = app.screen）。エッジは描画オブジェクトではなく、線分との距離で判定する。
 */
export class PointerInput {
  private readonly stage: Container;
  private readonly parts: InputParts;
  private gesture: DragGesture | undefined;
  private grab: NodeGrab | undefined;
  private readonly pinch: PinchInput;
  private readonly clicks = new ClickFilter();

  constructor(stage: Container, screen: Rectangle, parts: InputParts) {
    this.stage = stage;
    this.parts = parts;
    stage.eventMode = "static";
    stage.hitArea = screen;
    stage.cursor = "grab";
    // 2 本目の指を先に見分けられるよう、自分の listener より前に登録する
    this.pinch = new PinchInput(stage, parts.camera, this.endDrag.bind(this));
    stage.on("pointerdown", this.onDown, this);
    stage.on("globalpointermove", this.onMove, this);
    stage.on("pointerup", this.onUp, this);
    stage.on("pointerupoutside", this.onUp, this);
  }

  private onDown(event: FederatedPointerEvent): void {
    // 配置を待つあいだに見えているのは前のグラフなので、操作を受けない
    if (event.button !== 0 || this.pinch.active || !this.parts.scene.world.visible) {
      return;
    }
    const screen = { x: event.global.x, y: event.global.y };
    this.gesture = new DragGesture(event.pointerId, screen);
    this.grab = grabNodeAt(this.parts.scene, this.parts.camera.screenToWorld(screen), event.target);
    this.parts.layout.hold(this.grab?.nodeId);
  }

  private onMove(event: FederatedPointerEvent): void {
    if (this.gesture === undefined || event.pointerId !== this.gesture.pointerId) {
      return;
    }
    // フォーカス喪失などで pointerup を受け取れなかったときは、ボタンが離れた時点でドラッグを終える
    if (event.buttons === 0) {
      this.endDrag();
      return;
    }
    const screen = { x: event.global.x, y: event.global.y };
    const delta = this.gesture.moveTo(screen);
    if (delta === undefined) {
      return;
    }
    this.stage.cursor = "grabbing";
    const { scene, camera } = this.parts;
    if (this.grab === undefined) {
      camera.panBy(delta.x, delta.y);
    } else {
      camera.isCentered = false;
      dragNodeTo(scene, this.grab, camera.screenToWorld(screen));
    }
  }

  private onUp(event: FederatedPointerEvent): void {
    const gesture = this.gesture;
    if (gesture === undefined || event.pointerId !== gesture.pointerId) {
      return;
    }
    const nodeId = this.grab?.nodeId;
    this.endDrag();
    if (!gesture.moved && !this.clicks.isRepeat(gesture.start, performance.now())) {
      const { scene, camera } = this.parts;
      const world = camera.screenToWorld(gesture.start);
      const tolerance = EDGE_HIT_TOLERANCE_PX / camera.scale;
      this.parts.onSelect(selectionAt(world, nodeId, scene, tolerance));
    }
  }

  private endDrag(): void {
    this.gesture = undefined;
    this.grab = undefined;
    this.parts.layout.hold(undefined);
    this.stage.cursor = "grab";
  }
}
