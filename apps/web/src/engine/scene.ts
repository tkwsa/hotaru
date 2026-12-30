import { Container, Graphics } from "pixi.js";
import { type Highlight, nodeEmphasis } from "../model/selection.ts";
import type { Point, Topology } from "../model/topology.ts";
import { drawEdges } from "./edge.ts";
import type { EdgeRoute } from "./edge-path.ts";
import { NodeView } from "./node.ts";
import { TopologyGraph } from "./topology-graph.ts";

/**
 * 描画するもの（ノード・接続線）と、その座標を持つ。
 * ノード座標の Point は粒子とも共有し、ドラッグや再レイアウトではその場で書き換えて経路を追従させる。
 */
export class Scene {
  readonly world = new Container();
  readonly particleLayer = new Container();
  readonly graph = new TopologyGraph();
  readonly positions = new Map<string, Point>();
  /** 接続線の折れ点（キーは edgeKey）。無い線は直線で描く */
  routes: ReadonlyMap<string, EdgeRoute> = new Map();
  readonly nodeViews = new Map<string, NodeView>();
  private readonly nodeLayer = new Container();
  private readonly edgeLayer = new Graphics();
  private readonly highlightLayer = new Graphics();
  private selection: Highlight | undefined;
  private edgesDirty = false;

  constructor() {
    this.world.addChild(this.edgeLayer, this.highlightLayer, this.particleLayer, this.nodeLayer);
    // 初回のレイアウトが決まるまでは全ノードが原点に重なるので隠しておく
    this.world.visible = false;
  }

  reset(topology: Topology): void {
    this.graph.reset(topology);
    this.positions.clear();
    this.routes = new Map();
    for (const view of this.nodeViews.values()) {
      view.destroy();
    }
    this.nodeViews.clear();
    for (const node of this.graph.nodes) {
      this.addNode(node.id, node.label, { x: 0, y: 0 });
    }
    this.world.visible = false;
    this.setSelection(this.selection);
  }

  addNode(id: string, label: string, position: Point): void {
    const view = new NodeView({ id, label });
    const point = { ...position };
    view.moveTo(point);
    view.setEmphasis(nodeEmphasis(this.selection, id));
    this.positions.set(id, point);
    this.nodeViews.set(id, view);
    this.nodeLayer.addChild(view.container);
  }

  setSelection(selection: Highlight | undefined): void {
    this.selection = selection;
    for (const [id, view] of this.nodeViews) {
      view.setEmphasis(nodeEmphasis(selection, id));
    }
    this.edgesDirty = true;
  }

  /** ノードの座標を書き換えたあとに呼ぶ。ノードの表示を合わせ、次のフレームで線を描き直す */
  syncNodes(): void {
    for (const [id, view] of this.nodeViews) {
      const point = this.positions.get(id);
      if (point !== undefined) {
        view.moveTo(point);
      }
    }
    this.edgesDirty = true;
  }

  /** レイアウトで決まった折れ点に置き換える */
  setRoutes(routes: ReadonlyMap<string, EdgeRoute>): void {
    this.routes = routes;
    this.edgesDirty = true;
  }

  markEdgesDirty(): void {
    this.edgesDirty = true;
  }

  /** 毎フレーム呼ぶ。線は変化があったときだけ描き直す */
  render(): void {
    if (!this.edgesDirty) {
      return;
    }
    this.edgesDirty = false;
    drawEdges(this.edgeLayer, this.highlightLayer, this, this.selection);
  }

  /** ノードの container は label にノード ID を持つ（NodeView 参照）。 */
  nodeIdAt(target: unknown): string | undefined {
    if (!(target instanceof Container) || target.parent !== this.nodeLayer) {
      return undefined;
    }
    return this.nodeViews.has(target.label) ? target.label : undefined;
  }
}
