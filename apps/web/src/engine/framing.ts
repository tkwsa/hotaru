import type { Point } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import { freeAreas, largestFor, shortestMoveInto, wholeArea } from "./free-area.ts";
import { nodeBounds, nodeBoxes } from "./node-bounds.ts";
import { fitAround, isHidden, withMargin } from "./panel-covers.ts";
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

  /** 選んだノードが隠れていれば、見える所まで最短で動かす。空きが無ければ動かさない */
  reveal(positions: Positions): void {
    const box = this.pickedBox(positions);
    const { camera, covers } = this;
    if (box === undefined || !isHidden(camera.toScreen(box), camera.screen, covers.all())) {
      return;
    }
    const areas = freeAreas(camera.screen, covers.all());
    const move = shortestMoveInto(withMargin(camera.toScreen(box)), areas);
    if (move !== undefined) {
      camera.shift(move);
    }
  }

  /** 選んだノードを、見えている範囲の中央に出す。配置を待つあいだなら、決まってから出す */
  center(positions: Positions): void {
    const { camera } = this;
    camera.isCentered = true;
    const box = this.pickedBox(positions);
    if (box !== undefined) {
      camera.makeReadable();
      const areas = freeAreas(camera.screen, this.covers.all());
      const area = largestFor(withMargin(camera.toScreen(box)), areas);
      camera.centerOn(box, area ?? wholeArea(camera.screen));
    }
  }

  /** 配置が決まるか、画面の大きさが変わるたびに呼ぶ */
  follow(positions: Positions): void {
    if (this.camera.isCentered && this.pickedBox(positions) !== undefined) {
      this.center(positions);
    } else if (!this.camera.movedByUser) {
      this.fit(positions);
      this.reveal(positions);
    }
  }

  /** ズーム・パンを解除して、全ノードが収まる表示に戻す */
  refit(positions: Positions): void {
    this.camera.movedByUser = false;
    this.camera.isCentered = false;
    this.fit(positions);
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
