import type { Application } from "pixi.js";
import type { Topology } from "../model/topology.ts";
import type { Scene } from "./scene.ts";

/**
 * グラフを差し替えてから配置が決まるまでのあいだを受け持つ。座標がまだ無いので、新しいグラフは描けない。
 * 前のグラフがあれば、描画を止めて最後の絵を残す。無ければ、待っていることを知らせる。
 */
export class FirstLayout {
  private readonly app: Application;
  private readonly scene: Scene;
  private readonly onWaitingChange: (isWaiting: boolean) => void;

  constructor(app: Application, scene: Scene, onWaitingChange: (isWaiting: boolean) => void) {
    this.app = app;
    this.scene = scene;
    this.onWaitingChange = onWaitingChange;
  }

  /** scene を差し替える前に呼ぶ */
  begin(next: Topology): void {
    this.app.stop();
    if (this.scene.nodeViews.size === 0 && next.nodes.length > 0) {
      this.onWaitingChange(true);
    }
  }

  /** 配置が決まるたびに呼ぶ */
  end(): void {
    if (this.scene.world.visible) {
      this.app.start();
      this.onWaitingChange(false);
    }
  }
}
