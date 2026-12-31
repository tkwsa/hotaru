import type { Application } from "pixi.js";
import type { Point } from "../model/topology.ts";
import type { Framing } from "./framing.ts";
import type { Scene } from "./scene.ts";

/** 配置を計算した結果の知らせ */
export type LayoutEvents = {
  /** positions は、動き終わったあとの座標 */
  onLaidOut: (positions: ReadonlyMap<string, Point>) => void;
  onFailed: () => void;
};

/** 描けるグラフがまだ無いときの状態。ready なら描けている */
export type LayoutState = "arranging" | "ready" | "failed";

/**
 * グラフを差し替えてから配置が決まるまでのあいだを受け持つ。座標がまだ無いので、新しいグラフは描けない。
 * 前のグラフがあれば、描画を止めて最後の絵を残す。無ければ、待っていることを知らせる。
 */
export class FirstLayout {
  readonly events: LayoutEvents = {
    onLaidOut: this.end.bind(this),
    onFailed: this.fail.bind(this),
  };
  private readonly app: Application;
  private readonly scene: Scene;
  private readonly framing: Framing;
  private readonly onChange: (state: LayoutState) => void;

  constructor(
    app: Application,
    scene: Scene,
    framing: Framing,
    onChange: (state: LayoutState) => void,
  ) {
    this.app = app;
    this.scene = scene;
    this.framing = framing;
    this.onChange = onChange;
  }

  /** scene を差し替える前に呼ぶ */
  begin(): void {
    this.app.stop();
    if (this.scene.nodeViews.size === 0) {
      this.onChange("arranging");
    }
  }

  /** 配置が決まるたびに呼ばれる */
  private end(positions: ReadonlyMap<string, Point>): void {
    this.framing.follow(positions);
    if (this.scene.world.visible) {
      this.app.start();
      this.onChange("ready");
    }
  }

  /** 前の絵を残すと今のグラフに見えてしまうので、消して知らせる */
  private fail(): void {
    if (!this.scene.world.visible) {
      this.app.start();
      this.onChange("failed");
    }
  }
}
