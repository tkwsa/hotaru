import type { Application, Ticker } from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Replay } from "../model/replay.ts";
import type { Highlight, Selection } from "../model/selection.ts";
import type { Topology } from "../model/topology.ts";
import { CanvasHost, createApplication } from "./canvas-host.ts";
import { LayoutScheduler } from "./layout-scheduler.ts";
import { nodeBounds } from "./node-bounds.ts";
import { PointerInput } from "./pointer-input.ts";
import { Scene } from "./scene.ts";
import { Traffic } from "./traffic.ts";
import { ViewCamera } from "./view-camera.ts";

export type TopologyRendererOptions = { onSelect: (selection: Selection | undefined) => void };
/** 計測用。直近のフレームレートと、飛行中の光の玉の数（再生の玉は含まない） */
export type RenderStats = { fps: number; particles: number };

/**
 * PixiJS で通信トポロジーを描画する。描画物は Scene、光の玉は Traffic、配置は LayoutScheduler、
 * ズーム・パンは ViewCamera、操作は PointerInput と CanvasHost が受け持ち、ここはそれらをつなぐ。
 * 光の玉の座標は React の state を経由せず、PixiJS の ticker で毎フレーム更新する。
 */
export class TopologyRenderer {
  private readonly app: Application;
  private readonly scene = new Scene();
  private readonly traffic: Traffic;
  private readonly camera: ViewCamera;
  private readonly layout: LayoutScheduler;
  private readonly canvasHost: CanvasHost;
  readonly include: LayoutScheduler["include"];

  private constructor(app: Application, host: HTMLElement, options: TopologyRendererOptions) {
    this.app = app;
    this.camera = new ViewCamera(this.scene.world, app.screen);
    this.layout = new LayoutScheduler(this.scene, app.screen, this.camera.follow.bind(this.camera));
    this.include = this.layout.include.bind(this.layout);
    this.traffic = new Traffic(this.scene, this.layout);
    this.canvasHost = new CanvasHost(app, host, this.camera, this.layout);
    app.stage.addChild(this.scene.world);
    const { scene, camera, layout } = this;
    new PointerInput(app.stage, app.screen, { scene, camera, layout, onSelect: options.onSelect });
    app.ticker.add(this.tick, this);
  }

  static async create(host: HTMLElement, options: TopologyRendererOptions) {
    const app = await createApplication(host);
    try {
      return new TopologyRenderer(app, host, options);
    } catch (error) {
      app.destroy({ removeView: true }, { children: true });
      throw error;
    }
  }

  setTopology(topology: Topology): void {
    this.traffic.clear();
    this.scene.reset(topology);
    this.camera.movedByUser = false;
    this.layout.restart();
  }

  setSelection(selection: Highlight | undefined): void {
    this.scene.setSelection(selection);
    this.traffic.dimLive(selection?.kind === "trace");
  }

  setReplay(replay: Replay | undefined): void {
    this.traffic.play(replay);
  }

  /** 見ている時刻が飛んだとき、流れている途中の光の玉を消す。1 つのトレースの再生は続ける */
  clearTraffic(): void {
    this.traffic.clearShown();
  }

  /** ズーム・パンを解除して、全ノードが画面に収まる表示に戻す。 */
  fitToView(): void {
    this.camera.movedByUser = false;
    this.camera.fit(nodeBounds(this.scene.positions, this.scene.nodeViews));
  }

  emit(event: CommunicationEvent): void {
    this.traffic.emit(event);
  }

  stats(): RenderStats {
    return { fps: this.app.ticker.FPS, particles: this.traffic.size };
  }

  destroy(): void {
    this.layout.dispose();
    this.canvasHost.dispose();
    this.app.ticker.remove(this.tick, this);
    this.app.destroy({ removeView: true }, { children: true });
    this.traffic.destroy();
  }

  private tick(ticker: Ticker): void {
    if (this.layout.step(ticker.deltaMS)) {
      this.scene.syncNodes();
    }
    this.traffic.update(ticker.deltaMS);
    this.scene.render();
  }
}
