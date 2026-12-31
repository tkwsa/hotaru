import { isSameFocus } from "../model/focus.ts";
import type { Point } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import { fitGraph } from "./graph-fit.ts";
import { nodeBoxes } from "./node-bounds.ts";
import { type Covers, centerIn, revealIn } from "./panel-covers.ts";
import type { Scene } from "./scene.ts";
import type { ViewCamera } from "./view-camera.ts";

type Positions = ReadonlyMap<string, Point>;

/**
 * 図のどこを画面に出すかを決める。普段は全体が収まる表示を保ち、選んだノードがパネルに隠れるときは見える所へ動かす。
 * 全体では名前が小さくなるときは、調べているノードだけを収めて大きく出す。
 * 利用者がズーム・パンしたあとは、ノードを選んだり探したりしたときのほかは動かさない。
 * positions は、動き終わったあとの座標で受け取る。
 */
export class Framing {
  private readonly scene: Scene;
  private readonly camera: ViewCamera;
  private readonly covers: Covers;
  pickedId: string | undefined;
  /** 調べているノード */
  focused: ReadonlySet<string> = new Set();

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

  /**
   * 調べているノードを替えて、図を合わせる。利用者が動かしていれば、そのままにする。
   * takesOver なら、探したノードを中央に出している表示からも移る
   */
  focus(ids: ReadonlySet<string>, positions: Positions, takesOver: boolean): void {
    if (isSameFocus(ids, this.focused)) {
      return;
    }
    this.focused = ids;
    if (takesOver) {
      this.camera.stopCentering();
    }
    this.follow(positions);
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
    this.focused = new Set();
    this.release(positions);
  }

  /** @returns 出せる空きがあれば true */
  private moveToCenter(positions: Positions): boolean {
    const box = this.pickedBox(positions);
    return box !== undefined && centerIn(this.camera, box, this.covers.all());
  }

  private fit(positions: Positions): void {
    fitGraph(this.camera, nodeBoxes(positions, this.scene.nodeViews), this, this.covers);
  }

  /** 配置を待つあいだは座標が決まっていないので undefined */
  private pickedBox(positions: Positions): Bounds | undefined {
    const { nodeViews, world } = this.scene;
    return world.visible ? nodeBoxes(positions, nodeViews).get(this.pickedId ?? "") : undefined;
  }
}
