import { type Focus, focusedNodes, isGrownTrace, isSameFocus } from "../model/focus.ts";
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
  private pickedId: string | undefined;
  private focus: Focus;
  /** 「全体を表示」を押してから、別のものを選ぶまで true */
  private showsWhole = false;

  constructor(scene: Scene, camera: ViewCamera, covers: Covers) {
    this.scene = scene;
    this.camera = camera;
    this.covers = covers;
  }

  /**
   * 調べているもの（focus）と、選んだノードが見えるようにする。無くなれば全体に戻す。
   * 同じものを渡されたら、何もしない。利用者が動かしたあとは、選んだノードが隠れているときだけ動かす
   */
  look(focus: Focus, pickedId: string | undefined, positions: Positions): void {
    if (pickedId === this.pickedId && isSameFocus(focus, this.focus)) {
      return;
    }
    const isPicked = pickedId !== this.pickedId;
    // 開いているトレースに通信が届いただけなら、「全体を表示」を続ける
    this.showsWhole &&= !isPicked && isGrownTrace(this.focus, focus);
    this.focus = focus;
    this.pickedId = pickedId;
    this.camera.stopCentering();
    this.follow(positions);
    if (isPicked) {
      this.reveal(positions);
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

  /** ズーム・パンを解除して、全ノードが収まる表示に戻す。選んだものも、選び直すまで追わない */
  refit(positions: Positions): void {
    this.camera.isCentered = false;
    this.camera.movedByUser = false;
    this.showsWhole = true;
    this.fit(positions);
  }

  /** @returns 出せる空きがあれば true */
  private moveToCenter(positions: Positions): boolean {
    const box = this.pickedBox(positions);
    return box !== undefined && centerIn(this.camera, box, this.covers.all());
  }

  private fit(positions: Positions): void {
    const { graph, nodeViews } = this.scene;
    const focused = focusedNodes(this.showsWhole ? undefined : this.focus, graph.edges);
    fitGraph(this.camera, nodeBoxes(positions, nodeViews), focused, this.covers);
  }

  /** 選んだノードが隠れていれば、見える所まで動かす */
  private reveal(positions: Positions): void {
    // トレースは通り道の全体を優先し、選んだノードには合わせない
    const isOther = this.showsWhole || this.focus?.kind === "trace";
    const box = isOther ? undefined : this.pickedBox(positions);
    if (box !== undefined) {
      revealIn(this.camera, box, this.covers.all());
    }
  }

  /** 配置を待つあいだは座標が決まっていないので undefined */
  private pickedBox(positions: Positions): Bounds | undefined {
    const { nodeViews, world } = this.scene;
    return world.visible ? nodeBoxes(positions, nodeViews).get(this.pickedId ?? "") : undefined;
  }
}
