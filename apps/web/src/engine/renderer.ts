import type { Application, Ticker } from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Highlight, Selection } from "../model/selection.ts";
import type { Topology } from "../model/topology.ts";
import { animationDurationMs } from "./animation.ts";
import { CanvasHost, createApplication } from "./canvas-host.ts";
import { routeOf } from "./edge.ts";
import { LayoutScheduler } from "./layout-scheduler.ts";
import { nodeBounds } from "./node-bounds.ts";
import { ParticleSystem } from "./particle-system.ts";
import { PointerInput } from "./pointer-input.ts";
import { Scene } from "./scene.ts";
import { STATUS_COLORS } from "./status-colors.ts";
import { ViewCamera } from "./view-camera.ts";

export type TopologyRendererOptions = { onSelect: (selection: Selection | undefined) => void };
/** 計測用。直近のフレームレートと、飛行中の光の玉の数 */
export type RenderStats = { fps: number; particles: number };

/**
 * PixiJS で通信トポロジーを描画する。描画物は Scene、光の玉は ParticleSystem、配置は LayoutScheduler、
 * ズーム・パンは ViewCamera、操作は PointerInput と CanvasHost が受け持ち、ここはそれらをつなぐ。
 * 光の玉の座標は React の state を経由せず、PixiJS の ticker で毎フレーム更新する。
 */
export class TopologyRenderer {
  private readonly app: Application;
  private readonly scene = new Scene();
  private readonly particles: ParticleSystem;
  private readonly camera: ViewCamera;
  private readonly layout: LayoutScheduler;
  private readonly canvasHost: CanvasHost;

  private constructor(app: Application, host: HTMLElement, options: TopologyRendererOptions) {
    this.app = app;
    this.particles = new ParticleSystem(this.scene.particleLayer);
    this.camera = new ViewCamera(this.scene.world, app.screen);
    this.layout = new LayoutScheduler(this.scene, this.camera.follow.bind(this.camera));
    this.canvasHost = new CanvasHost(app, host, this.camera, this.fitToView.bind(this));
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
    this.particles.clear();
    this.scene.reset(topology);
    this.camera.movedByUser = false;
    this.layout.restart();
  }

  setSelection(selection: Highlight | undefined): void {
    this.scene.setSelection(selection);
  }

  /** ズーム・パンを解除して、全ノードが画面に収まる表示に戻す。 */
  fitToView(): void {
    this.camera.movedByUser = false;
    this.camera.fit(nodeBounds(this.scene.positions, this.scene.nodeViews));
  }

  emit(event: CommunicationEvent): void {
    this.layout.include(event);
    const from = this.scene.positions.get(event.source);
    const to = this.scene.positions.get(event.target);
    // 非表示タブでは ticker が止まり粒子が解放されないため、表示されない通信は描かない
    if (document.hidden || from === undefined || to === undefined) {
      return;
    }
    const durationMs = animationDurationMs(event.durationMs);
    const route = routeOf(this.scene.routes, event.source, event.target);
    this.particles.launch(from, to, route, durationMs, STATUS_COLORS[event.status]);
  }

  stats(): RenderStats {
    return { fps: this.app.ticker.FPS, particles: this.particles.size };
  }

  destroy(): void {
    this.layout.dispose();
    this.canvasHost.dispose();
    this.app.ticker.remove(this.tick, this);
    this.app.destroy({ removeView: true }, { children: true });
    this.particles.destroy();
  }

  private tick(ticker: Ticker): void {
    if (this.layout.step(ticker.deltaMS)) {
      this.scene.syncNodes();
    }
    this.particles.update(ticker.deltaMS);
    this.scene.render();
  }
}
