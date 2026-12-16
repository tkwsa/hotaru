import type { Container, FederatedPointerEvent, Rectangle } from "pixi.js";
import type { Selection } from "../model/selection.ts";
import { DragGesture, grabNodeAt, type NodeGrab } from "./drag-gesture.ts";
import { selectionAt } from "./hit-test.ts";
import type { LayoutScheduler } from "./layout-scheduler.ts";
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

  constructor(stage: Container, screen: Rectangle, parts: InputParts) {
    this.stage = stage;
    this.parts = parts;
    stage.eventMode = "static";
    stage.hitArea = screen;
    stage.cursor = "grab";
    stage.on("pointerdown", this.onDown, this);
    stage.on("globalpointermove", this.onMove, this);
    stage.on("pointerup", this.onUp, this);
    stage.on("pointerupoutside", this.onUp, this);
  }

  private onDown(event: FederatedPointerEvent): void {
    if (event.button !== 0) {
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
    if (this.grab === undefined) {
      this.parts.camera.panBy(delta.x, delta.y);
      return;
    }
    const point = this.parts.scene.positions.get(this.grab.nodeId);
    if (point === undefined) {
      return;
    }
    const world = this.parts.camera.screenToWorld(screen);
    point.x = world.x - this.grab.offset.x;
    point.y = world.y - this.grab.offset.y;
    this.parts.scene.syncNodes();
  }

  private onUp(event: FederatedPointerEvent): void {
    const gesture = this.gesture;
    if (gesture === undefined || event.pointerId !== gesture.pointerId) {
      return;
    }
    const nodeId = this.grab?.nodeId;
    this.endDrag();
    if (!gesture.moved) {
      const { scene, camera } = this.parts;
      const world = camera.screenToWorld(gesture.start);
      const tolerance = EDGE_HIT_TOLERANCE_PX / camera.scale;
      this.parts.onSelect(
        selectionAt(world, nodeId, scene.graph.edges, scene.positions, tolerance),
      );
    }
  }

  private endDrag(): void {
    this.gesture = undefined;
    this.grab = undefined;
    this.parts.layout.hold(undefined);
    this.stage.cursor = "grab";
  }
}
