import { focusedNodes } from "../model/focus.ts";
import type { Highlight } from "../model/highlight.ts";
import type { Point } from "../model/topology.ts";
import type { CanvasHost } from "./canvas-host.ts";
import type { Framing } from "./framing.ts";
import type { LayoutScheduler } from "./layout-scheduler.ts";
import type { Scene } from "./scene.ts";

/** 画面のほかの部品から、図の見せ方を変える操作 */
export class ViewControl {
  private readonly framing: Framing;
  private readonly canvasHost: CanvasHost;
  private readonly scene: Scene;
  private readonly layout: LayoutScheduler;

  constructor(framing: Framing, canvasHost: CanvasHost, scene: Scene, layout: LayoutScheduler) {
    this.framing = framing;
    this.canvasHost = canvasHost;
    this.scene = scene;
    this.layout = layout;
  }

  /** ズーム・パンを解除して、全ノードが画面に収まる表示に戻す */
  fit(): void {
    this.framing.refit(this.settled());
  }

  /** 選んだものやトレースの通り道を、読める大きさで見せる。パネルを画面に出したあとに呼ぶ */
  focus(highlight: Highlight | undefined): void {
    const ids = focusedNodes(highlight, this.scene.graph.edges);
    this.canvasHost.resize();
    this.framing.focus(ids, this.settled(), highlight?.kind === "trace");
  }

  /** 選んだノードがパネルに隠れていれば、見える所まで動かす。パネルを画面に出したあとに呼ぶ */
  pick(id: string | undefined): void {
    this.framing.pick(id);
    // パネルを出すと図の領域が縮む。監視の知らせを待たずに合わせてから測る
    this.canvasHost.resize();
    if (id === undefined) {
      this.framing.release(this.settled());
    } else {
      this.framing.reveal(this.settled());
    }
  }

  /** 選んだノードを、見えている範囲の中央に出す */
  show(id: string): void {
    this.framing.pick(id);
    this.canvasHost.resize();
    this.framing.center(this.settled());
  }

  /** 動き終わったあとのノードの座標。途中の座標に画面を合わせないために使う */
  private settled(): ReadonlyMap<string, Point> {
    return this.layout.transition.settled(this.scene.positions);
  }
}
