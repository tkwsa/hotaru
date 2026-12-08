import { Application, Container, Graphics, type Texture, type Ticker } from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Point, Topology } from "../model/topology.ts";
import { animationDurationMs } from "./animation.ts";
import { drawEdge } from "./edge.ts";
import { createGlowTexture } from "./glow-texture.ts";
import { circularLayout } from "./layout.ts";
import { createNodeView } from "./node.ts";
import { Particle } from "./particle.ts";
import { ParticlePool } from "./particle-pool.ts";
import { STATUS_COLORS } from "./status-colors.ts";

const BACKGROUND_COLOR = 0x0b0d17;
const MAX_ACTIVE_PARTICLES = 2000;
const LAYOUT_RADIUS = 260;
const WORLD_ORIGIN: Point = { x: 0, y: 0 };

/**
 * PixiJS で通信トポロジーを描画する。
 * ノード・接続線・光の玉はワールド座標で配置し、ウィンドウサイズの変化は world コンテナの位置だけで吸収する。
 * 光の玉の座標は React の state を経由せず、PixiJS の ticker で毎フレーム更新する。
 */
export class TopologyRenderer {
  private readonly app: Application;
  private readonly glowTexture: Texture;
  private readonly world = new Container();
  private readonly edgeLayer = new Graphics();
  private readonly nodeLayer = new Container();
  private readonly particleLayer = new Container();
  private readonly pool: ParticlePool<Particle>;
  private readonly activeParticles = new Set<Particle>();
  private positions = new Map<string, Point>();

  private constructor(app: Application, glowTexture: Texture) {
    this.app = app;
    this.glowTexture = glowTexture;
    this.pool = new ParticlePool(
      () => {
        const particle = new Particle(this.glowTexture);
        this.particleLayer.addChild(particle.sprite);
        return particle;
      },
      (particle) => particle.reset(),
    );
    this.world.addChild(this.edgeLayer, this.particleLayer, this.nodeLayer);
    app.stage.addChild(this.world);
    app.ticker.add(this.tick);
    app.renderer.on("resize", this.centerWorld);
    this.centerWorld();
  }

  static async create(host: HTMLElement): Promise<TopologyRenderer> {
    const app = new Application();
    await app.init({
      resizeTo: host,
      background: BACKGROUND_COLOR,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio,
    });
    try {
      const glowTexture = createGlowTexture();
      host.appendChild(app.canvas);
      return new TopologyRenderer(app, glowTexture);
    } catch (error) {
      app.destroy({ removeView: true }, { children: true });
      throw error;
    }
  }

  setTopology(topology: Topology): void {
    this.positions = circularLayout(
      topology.nodes.map((node) => node.id),
      WORLD_ORIGIN,
      LAYOUT_RADIUS,
    );

    this.edgeLayer.clear();
    for (const edge of topology.edges) {
      const from = this.positions.get(edge.source);
      const to = this.positions.get(edge.target);
      if (from !== undefined && to !== undefined) drawEdge(this.edgeLayer, from, to);
    }

    for (const child of this.nodeLayer.removeChildren()) child.destroy({ children: true });
    for (const node of topology.nodes) {
      const position = this.positions.get(node.id);
      if (position !== undefined) this.nodeLayer.addChild(createNodeView(node, position));
    }
  }

  emit(event: CommunicationEvent): void {
    // 非表示タブでは ticker が止まり粒子が解放されないため、表示されない通信は描かない
    if (document.hidden) return;
    const from = this.positions.get(event.source);
    const to = this.positions.get(event.target);
    if (from === undefined || to === undefined) return;
    if (this.activeParticles.size >= MAX_ACTIVE_PARTICLES) return;

    const particle = this.pool.acquire();
    particle.launch(from, to, animationDurationMs(event.durationMs), STATUS_COLORS[event.status]);
    this.activeParticles.add(particle);
  }

  destroy(): void {
    this.app.ticker.remove(this.tick);
    this.app.renderer.off("resize", this.centerWorld);
    this.app.destroy({ removeView: true }, { children: true });
    this.glowTexture.destroy(true);
  }

  private readonly tick = (ticker: Ticker): void => {
    for (const particle of this.activeParticles) {
      if (particle.update(ticker.deltaMS)) continue;
      this.activeParticles.delete(particle);
      this.pool.release(particle);
    }
  };

  private readonly centerWorld = (): void => {
    const { width, height } = this.app.screen;
    this.world.position.set(width / 2, height / 2);
  };
}
