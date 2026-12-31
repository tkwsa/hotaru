import type { Application, Ticker } from "pixi.js";
import type { GraphLook } from "../model/graph-look.ts";
import type { Highlight } from "../model/highlight.ts";
import type { Selection } from "../model/selection.ts";
import type { Topology } from "../model/topology.ts";
import { CanvasHost, createApplication } from "./canvas-host.ts";
import { FirstLayout, type LayoutState } from "./first-layout.ts";
import { Framing } from "./framing.ts";
import { LayoutScheduler } from "./layout-scheduler.ts";
import type { Covers } from "./panel-covers.ts";
import { PointerInput } from "./pointer-input.ts";
import type { RenderStats } from "./render-stats.ts";
import { Scene } from "./scene.ts";
import { Traffic } from "./traffic.ts";
import { ViewCamera } from "./view-camera.ts";
import { ViewControl } from "./view-control.ts";

export type TopologyRendererOptions = {
  onSelect: (selection: Selection | undefined) => void;
  onLayoutChange: (state: LayoutState) => void;
  covers: Covers;
};

/**
 * PixiJS で通信トポロジーを描画する。描画物は Scene、光の玉は Traffic、配置は LayoutScheduler、
 * ズーム・パンは ViewCamera、操作は PointerInput と CanvasHost が受け持ち、ここはそれらをつなぐ。
 * 光の玉の座標は React の state を経由せず、PixiJS の ticker で毎フレーム更新する。
 */
export class TopologyRenderer {
  private readonly app: Application;
  private readonly scene = new Scene();
  readonly traffic: Traffic;
  private readonly camera: ViewCamera;
  readonly view: ViewControl;
  private readonly layout: LayoutScheduler;
  private readonly firstLayout: FirstLayout;
  private readonly canvasHost: CanvasHost;
  readonly include: LayoutScheduler["include"];
  readonly setKinds = this.scene.setKinds.bind(this.scene);
  readonly setSlow = this.scene.setSlow.bind(this.scene);
  readonly graph = this.scene.graph;

  private constructor(app: Application, host: HTMLElement, options: TopologyRendererOptions) {
    this.app = app;
    this.camera = new ViewCamera(this.scene.world, app.screen);
    const framing = new Framing(this.scene, this.camera, options.covers);
    this.firstLayout = new FirstLayout(app, this.scene, framing, options.onLayoutChange);
    this.layout = new LayoutScheduler(this.scene, app.screen, this.firstLayout.events);
    this.include = this.layout.include.bind(this.layout);
    this.traffic = new Traffic(this.scene, this.layout);
    this.canvasHost = new CanvasHost(app, host, this.camera, this.layout);
    this.view = new ViewControl(framing, this.canvasHost, this.scene, this.layout);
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

  setTopology(topology: Topology, look: GraphLook): void {
    this.firstLayout.begin();
    this.traffic.clear();
    this.scene.reset(topology, look);
    this.camera.movedByUser = false;
    this.layout.restart();
  }

  setSelection(selection: Highlight | undefined): void {
    this.scene.setSelection(selection);
    this.traffic.setSelection(selection);
  }

  stats(): RenderStats {
    return { fps: this.app.ticker.FPS, particles: this.traffic.size };
  }

  destroy(): void {
    this.layout.runner.dispose();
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
