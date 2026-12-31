import type { Point } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import { nodeBounds, nodeBoxes } from "./node-bounds.ts";
import { centerIn, fitAround, revealIn } from "./panel-covers.ts";
import type { Scene } from "./scene.ts";
import type { ViewCamera } from "./view-camera.ts";

type Positions = ReadonlyMap<string, Point>;

/** 図の上に重なっているパネルの範囲（画面座標） */
export type Covers = {
  /** いつも出ている左上のパネル */
  fixed: () => Bounds[];
  /** 選んだものの詳細や障害の知らせも含めた、すべて */
  all: () => Bounds[];
};

/**
 * 図のどこを画面に出すかを決める。普段は全体が収まる表示を保ち、選んだノードがパネルに隠れるときは見える所へ動かす。
 * 利用者がズーム・パンしたあとは、ノードを選んだり探したりしたときのほかは動かさない。
 * positions は、動き終わったあとの座標で受け取る。
 */
export class Framing {
  private readonly scene: Scene;
  private readonly camera: ViewCamera;
  private readonly covers: Covers;
  private pickedId: string | undefined;

  constructor(scene: Scene, camera: ViewCamera, covers: Covers) {
    this.scene = scene;
    this.camera = camera;
    this.covers = covers;
  }

  /** 選んだノードを覚える。選択が無くなったら undefined を渡す */
  pick(id: string | undefined): void {
    if (id !== this.pickedId) {
      this.pickedId = id;
      this.camera.isCentered = false;
    }
  }

  /** 選んだノードが隠れていれば、見える所まで動かす */
  reveal(positions: Positions): void {
    const box = this.pickedBox(positions);
    if (box !== undefined) {
      revealIn(this.camera, box, this.covers.all());
    }
  }

  /** 選んだノードを、見えている範囲の中央に出す。配置を待つあいだなら、決まってから出す */
  center(positions: Positions): void {
    this.camera.isCentered = true;
    this.moveToCenter(positions);
  }

  /** 配置が決まるか、画面の大きさが変わるたびに呼ぶ */
  follow(positions: Positions): void {
    const isDone = this.camera.isCentered && this.moveToCenter(positions);
    if (!isDone && !this.camera.movedByUser) {
      this.fit(positions);
      this.reveal(positions);
    }
  }

  /** 選択が無くなったとき、見せるためにずらしていた図を戻す。利用者が動かしていれば、そのままにする */
  release(positions: Positions): void {
    this.pick(undefined);
    if (!this.camera.movedByUser) {
      this.fit(positions);
    }
  }

  /** ズーム・パンを解除して、全ノードが収まる表示に戻す。選んだノードも、選び直すまで追わない */
  refit(positions: Positions): void {
    this.camera.movedByUser = false;
    this.release(positions);
  }

  /** @returns 出せる空きがあれば true */
  private moveToCenter(positions: Positions): boolean {
    const box = this.pickedBox(positions);
    return box !== undefined && centerIn(this.camera, box, this.covers.all());
  }

  private fit(positions: Positions): void {
    const boxes = [...nodeBoxes(positions, this.scene.nodeViews).values()];
    const bounds = nodeBounds(boxes);
    if (bounds !== undefined) {
      fitAround(this.camera, bounds, boxes, this.covers.fixed());
    }
  }

  /** 配置を待つあいだは座標が決まっていないので undefined */
  private pickedBox(positions: Positions): Bounds | undefined {
    if (this.pickedId === undefined || !this.scene.world.visible) {
      return undefined;
    }
    return nodeBoxes(positions, this.scene.nodeViews).get(this.pickedId);
  }
}
