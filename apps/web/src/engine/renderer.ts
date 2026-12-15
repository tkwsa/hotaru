import {
  Application,
  Container,
  type FederatedPointerEvent,
  Graphics,
  type Texture,
  type Ticker,
} from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { isEdgeHighlighted, isNodeSelected, type Selection } from "../model/selection.ts";
import type { Point, Topology, TopologyEdge } from "../model/topology.ts";
import { animationDurationMs } from "./animation.ts";
import { type Bounds, Camera } from "./camera.ts";
import { drawEdge, HIGHLIGHTED_EDGE_STYLE } from "./edge.ts";
import { createGlowTexture } from "./glow-texture.ts";
import { findEdgeAt } from "./hit-test.ts";
import { alignToPrevious, layeredLayout } from "./layout.ts";
import { LayoutTransition } from "./layout-transition.ts";
import { NodeView } from "./node.ts";
import { Particle } from "./particle.ts";
import { ParticlePool } from "./particle-pool.ts";
import { STATUS_COLORS } from "./status-colors.ts";
import { themeColor } from "./theme.ts";
import { TopologyGraph } from "./topology-graph.ts";

const BACKGROUND_COLOR = themeColor("background");
const MAX_ACTIVE_PARTICLES = 2000;
const FIT_PADDING = 48;
const FIT_MAX_SCALE = 1.25;
const WHEEL_ZOOM_SENSITIVITY = 0.0015;
const WHEEL_LINE_HEIGHT = 16;
const DRAG_THRESHOLD_PX = 4;
const EDGE_HIT_TOLERANCE_PX = 8;
const RELAYOUT_DELAY_MS = 250;
const NEW_NODE_OFFSET = 200;

export type TopologyRendererOptions = {
  onSelect: (selection: Selection | undefined) => void;
};

type PointerDrag = {
  pointerId: number;
  start: Point;
  last: Point;
  moved: boolean;
  nodeId?: string;
  grabOffset: Point;
};

export type RenderStats = {
  fps: number;
  particles: number;
};

/**
 * PixiJS で通信トポロジーを描画する。
 * ノード・接続線・光の玉はワールド座標で配置し、ズーム・パンは Camera を world コンテナに反映して表現する。
 * ノード座標の Point は粒子とも共有し、ドラッグや再レイアウトではその場で書き換えて経路を追従させる。
 * 光の玉の座標は React の state を経由せず、PixiJS の ticker で毎フレーム更新する。
 */
export class TopologyRenderer {
  private readonly app: Application;
  private readonly host: HTMLElement;
  private readonly options: TopologyRendererOptions;
  private readonly glowTexture: Texture;
  private readonly world = new Container();
  private readonly edgeLayer = new Graphics();
  private readonly highlightLayer = new Graphics();
  private readonly nodeLayer = new Container();
  private readonly particleLayer = new Container();
  private readonly pool: ParticlePool<Particle>;
  private readonly activeParticles = new Set<Particle>();
  private readonly camera = new Camera();
  private readonly graph = new TopologyGraph();
  private readonly positions = new Map<string, Point>();
  private readonly nodeViews = new Map<string, NodeView>();
  /** 通信から見つかり、まだレイアウトで位置が決まっていない（仮置きの）ノード */
  private readonly unplacedNodes = new Set<string>();
  private readonly transition = new LayoutTransition();
  private readonly resizeObserver: ResizeObserver;
  private selection: Selection | undefined;
  private drag: PointerDrag | undefined;
  private cameraMovedByUser = false;
  private hasLaidOut = false;
  private edgesDirty = false;
  private layoutGeneration = 0;
  private relayoutTimer: ReturnType<typeof setTimeout> | undefined;
  private stopWatchingResolution: () => void = () => {};
  private destroyed = false;

  private constructor(
    app: Application,
    host: HTMLElement,
    glowTexture: Texture,
    options: TopologyRendererOptions,
  ) {
    this.app = app;
    this.host = host;
    this.glowTexture = glowTexture;
    this.options = options;
    this.pool = new ParticlePool(
      () => {
        const particle = new Particle(this.glowTexture);
        this.particleLayer.addChild(particle.sprite);
        return particle;
      },
      (particle) => particle.reset(),
    );
    this.world.addChild(this.edgeLayer, this.highlightLayer, this.particleLayer, this.nodeLayer);
    this.world.visible = false;
    app.stage.addChild(this.world);

    app.stage.eventMode = "static";
    app.stage.hitArea = app.screen;
    app.stage.cursor = "grab";
    app.stage.on("pointerdown", this.onPointerDown);
    app.stage.on("globalpointermove", this.onPointerMove);
    app.stage.on("pointerup", this.onPointerUp);
    app.stage.on("pointerupoutside", this.onPointerUp);
    app.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    app.ticker.add(this.tick);

    // PixiJS の resizeTo は window の resize しか見ないため、host 自体のサイズ変化を監視する
    this.resizeObserver = new ResizeObserver(this.onResize);
    this.resizeObserver.observe(host);
    this.watchResolution();
  }

  static async create(
    host: HTMLElement,
    options: TopologyRendererOptions,
  ): Promise<TopologyRenderer> {
    const app = new Application();
    await app.init({
      width: Math.max(1, host.clientWidth),
      height: Math.max(1, host.clientHeight),
      background: BACKGROUND_COLOR,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio,
    });
    try {
      const glowTexture = createGlowTexture();
      host.appendChild(app.canvas);
      return new TopologyRenderer(app, host, glowTexture, options);
    } catch (error) {
      app.destroy({ removeView: true }, { children: true });
      throw error;
    }
  }

  setTopology(topology: Topology): void {
    this.graph.reset(topology);
    this.positions.clear();
    for (const view of this.nodeViews.values()) view.destroy();
    this.nodeViews.clear();
    this.unplacedNodes.clear();
    for (const particle of this.activeParticles) this.pool.release(particle);
    this.activeParticles.clear();

    for (const node of this.graph.nodes) this.addNodeView(node.id, node.label, { x: 0, y: 0 });
    // 初回のレイアウトが決まるまでは全ノードが原点に重なるので隠しておく
    this.hasLaidOut = false;
    this.world.visible = false;
    this.cameraMovedByUser = false;
    this.setSelection(this.selection);
    this.relayout();
  }

  setSelection(selection: Selection | undefined): void {
    this.selection = selection;
    for (const [id, view] of this.nodeViews) {
      view.setSelected(isNodeSelected(selection, id));
    }
    this.edgesDirty = true;
  }

  /** ズーム・パンを解除して、全ノードが画面に収まる表示に戻す。 */
  fitToView(): void {
    this.cameraMovedByUser = false;
    this.fitCamera(this.positions);
  }

  emit(event: CommunicationEvent): void {
    this.includeRoute(event);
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

  /** 計測用。直近のフレームレートと、飛行中の光の玉の数 */
  stats(): RenderStats {
    return { fps: this.app.ticker.FPS, particles: this.activeParticles.size };
  }

  destroy(): void {
    this.destroyed = true;
    clearTimeout(this.relayoutTimer);
    this.resizeObserver.disconnect();
    this.stopWatchingResolution();
    this.app.canvas.removeEventListener("wheel", this.onWheel);
    this.app.ticker.remove(this.tick);
    this.app.destroy({ removeView: true }, { children: true });
    this.glowTexture.destroy(true);
  }

  /** 初めて見えたサービスや経路を描画に加え、少し待ってからまとめて再レイアウトする。 */
  private includeRoute(route: TopologyEdge): void {
    const change = this.graph.include(route);
    if (!change.addedEdge) return;
    for (const id of change.addedNodes) {
      const neighbor = this.positions.get(id === route.source ? route.target : route.source);
      const offset = id === route.source ? -NEW_NODE_OFFSET : NEW_NODE_OFFSET;
      const start =
        neighbor === undefined ? { x: 0, y: 0 } : { x: neighbor.x + offset, y: neighbor.y };
      this.addNodeView(id, id, start);
      this.unplacedNodes.add(id);
    }
    this.edgesDirty = true;
    clearTimeout(this.relayoutTimer);
    this.relayoutTimer = setTimeout(() => this.relayout(), RELAYOUT_DELAY_MS);
  }

  private addNodeView(id: string, label: string, position: Point): void {
    const view = new NodeView({ id, label });
    const point = { ...position };
    view.moveTo(point);
    this.positions.set(id, point);
    this.nodeViews.set(id, view);
    this.nodeLayer.addChild(view.container);
  }

  private relayout(): void {
    const generation = ++this.layoutGeneration;
    const nodes = [...this.nodeViews].map(([id, view]) => ({
      id,
      width: view.width,
      height: view.height,
    }));
    layeredLayout(nodes, [...this.graph.edges]).then(
      (layout) => {
        if (this.destroyed || generation !== this.layoutGeneration) return;
        this.applyLayout(layout);
      },
      (error: Error) => console.error("Failed to lay out the topology", error),
    );
  }

  private applyLayout(layout: ReadonlyMap<string, Point>): void {
    // 仮置きのノードを基準に混ぜると、ノードが増えるたびに既存のノードまでずれる
    const placed = new Map([...this.positions].filter(([id]) => !this.unplacedNodes.has(id)));
    const targets = this.hasLaidOut ? alignToPrevious(layout, placed) : layout;
    for (const id of layout.keys()) this.unplacedNodes.delete(id);
    const dragging = this.drag?.nodeId;
    const moves = [...targets].flatMap(([id, to]) => {
      const point = this.positions.get(id);
      return point === undefined || id === dragging ? [] : [{ point, to }];
    });

    if (this.hasLaidOut) {
      this.transition.start(moves);
    } else {
      for (const { point, to } of moves) {
        point.x = to.x;
        point.y = to.y;
      }
      this.syncNodeViews();
      this.hasLaidOut = true;
      this.world.visible = true;
    }
    this.edgesDirty = true;
    if (!this.cameraMovedByUser) this.fitCamera(targets);
  }

  private fitCamera(positions: ReadonlyMap<string, Point>): void {
    const bounds = this.boundsOf(positions);
    if (bounds === undefined) return;
    this.camera.fit(bounds, this.app.screen, FIT_PADDING, FIT_MAX_SCALE);
    this.applyCamera();
  }

  private boundsOf(positions: ReadonlyMap<string, Point>): Bounds | undefined {
    const bounds: Bounds = {
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    };
    for (const [id, point] of positions) {
      const view = this.nodeViews.get(id);
      if (view === undefined) continue;
      bounds.minX = Math.min(bounds.minX, point.x - view.width / 2);
      bounds.minY = Math.min(bounds.minY, point.y - view.height / 2);
      bounds.maxX = Math.max(bounds.maxX, point.x + view.width / 2);
      bounds.maxY = Math.max(bounds.maxY, point.y + view.height / 2);
    }
    return Number.isFinite(bounds.minX) ? bounds : undefined;
  }

  private applyCamera(): void {
    this.world.position.set(this.camera.x, this.camera.y);
    this.world.scale.set(this.camera.scale);
  }

  private syncNodeViews(): void {
    for (const [id, view] of this.nodeViews) {
      const point = this.positions.get(id);
      if (point !== undefined) view.moveTo(point);
    }
  }

  private redrawEdges(): void {
    this.edgeLayer.clear();
    this.highlightLayer.clear();
    for (const edge of this.graph.edges) {
      const from = this.positions.get(edge.source);
      const to = this.positions.get(edge.target);
      if (from === undefined || to === undefined) continue;
      drawEdge(this.edgeLayer, from, to);
      if (isEdgeHighlighted(this.selection, edge)) {
        drawEdge(this.highlightLayer, from, to, HIGHLIGHTED_EDGE_STYLE);
      }
    }
  }

  private readonly tick = (ticker: Ticker): void => {
    if (this.transition.step(ticker.deltaMS)) {
      this.syncNodeViews();
      this.edgesDirty = true;
    }
    for (const particle of this.activeParticles) {
      if (particle.update(ticker.deltaMS)) continue;
      this.activeParticles.delete(particle);
      this.pool.release(particle);
    }
    if (this.edgesDirty) {
      this.redrawEdges();
      this.edgesDirty = false;
    }
  };

  private readonly onPointerDown = (event: FederatedPointerEvent): void => {
    if (event.button !== 0) return;
    const screen = { x: event.global.x, y: event.global.y };
    const nodeId = this.nodeIdAt(event);
    const point = nodeId === undefined ? undefined : this.positions.get(nodeId);
    const world = this.camera.screenToWorld(screen);
    this.drag = {
      pointerId: event.pointerId,
      start: screen,
      last: screen,
      moved: false,
      nodeId,
      grabOffset:
        point === undefined ? { x: 0, y: 0 } : { x: world.x - point.x, y: world.y - point.y },
    };
    if (point !== undefined) this.transition.cancel(point);
  };

  private readonly onPointerMove = (event: FederatedPointerEvent): void => {
    const drag = this.drag;
    if (drag === undefined || event.pointerId !== drag.pointerId) return;
    // フォーカス喪失などで pointerup を受け取れなかったときは、ボタンが離れた時点でドラッグを終える
    if (event.buttons === 0) {
      this.endDrag();
      return;
    }
    const screen = { x: event.global.x, y: event.global.y };
    if (!drag.moved) {
      if (Math.hypot(screen.x - drag.start.x, screen.y - drag.start.y) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      this.app.stage.cursor = "grabbing";
    }

    const point = drag.nodeId === undefined ? undefined : this.positions.get(drag.nodeId);
    if (point === undefined) {
      this.camera.panBy(screen.x - drag.last.x, screen.y - drag.last.y);
      this.applyCamera();
      this.cameraMovedByUser = true;
    } else {
      const world = this.camera.screenToWorld(screen);
      point.x = world.x - drag.grabOffset.x;
      point.y = world.y - drag.grabOffset.y;
      this.nodeViews.get(drag.nodeId ?? "")?.moveTo(point);
      this.edgesDirty = true;
    }
    drag.last = screen;
  };

  private readonly onPointerUp = (event: FederatedPointerEvent): void => {
    const drag = this.drag;
    if (drag === undefined || event.pointerId !== drag.pointerId) return;
    this.endDrag();
    if (!drag.moved) this.options.onSelect(this.selectionAt(drag.start, drag.nodeId));
  };

  /** ノードの container は label にノード ID を持つ（NodeView 参照）。 */
  private nodeIdAt(event: FederatedPointerEvent): string | undefined {
    const target = event.target;
    if (!(target instanceof Container) || target.parent !== this.nodeLayer) return undefined;
    return this.nodeViews.has(target.label) ? target.label : undefined;
  }

  private endDrag(): void {
    this.drag = undefined;
    this.app.stage.cursor = "grab";
  }

  private selectionAt(screen: Point, nodeId: string | undefined): Selection | undefined {
    if (nodeId !== undefined) return { kind: "node", id: nodeId };
    const edge = findEdgeAt(
      this.camera.screenToWorld(screen),
      this.graph.edges,
      this.positions,
      EDGE_HIT_TOLERANCE_PX / this.camera.scale,
    );
    return edge === undefined
      ? undefined
      : { kind: "edge", source: edge.source, target: edge.target };
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const deltaY =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? event.deltaY * WHEEL_LINE_HEIGHT
        : event.deltaY;
    this.camera.zoomAt(
      { x: event.offsetX, y: event.offsetY },
      Math.exp(-deltaY * WHEEL_ZOOM_SENSITIVITY),
    );
    this.applyCamera();
    this.cameraMovedByUser = true;
  };

  private readonly onResize = (): void => {
    const { width: oldWidth, height: oldHeight } = this.app.screen;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    if (width === oldWidth && height === oldHeight) return;
    this.app.renderer.resize(width, height);
    this.app.stage.hitArea = this.app.screen;
    if (this.cameraMovedByUser) {
      // 利用者が見ていた場所を画面中央に保つ
      this.camera.panBy((width - oldWidth) / 2, (height - oldHeight) / 2);
      this.applyCamera();
    } else {
      this.fitCamera(this.positions);
    }
  };

  /** ウィンドウを別解像度のモニターへ移したときやブラウザのズームで、描画解像度を追従させる。 */
  private watchResolution(): void {
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const onChange = (): void => {
      const { width, height } = this.app.screen;
      this.app.renderer.resize(width, height, window.devicePixelRatio);
      this.stopWatchingResolution();
      this.watchResolution();
    };
    query.addEventListener("change", onChange, { once: true });
    this.stopWatchingResolution = () => query.removeEventListener("change", onChange);
  }
}
