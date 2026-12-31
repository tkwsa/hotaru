import { Container, Graphics } from "pixi.js";
import type { GraphLook } from "../model/graph-look.ts";
import type { Highlight } from "../model/highlight.ts";
import type { Point, Topology, TopologyNode } from "../model/topology.ts";
import type { EdgeRoute } from "./bend.ts";
import { drawEdges } from "./edge.ts";
import type { NodeView } from "./node.ts";
import { NodeLayer } from "./node-layer.ts";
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
  private readonly nodes = new NodeLayer();
  readonly nodeViews = this.nodes.views;
  readonly setKinds = this.nodes.setKinds.bind(this.nodes);
  readonly nodeIdAt = this.nodes.idAt.bind(this.nodes);
  private readonly edgeLayer = new Graphics();
  private readonly highlightLayer = new Graphics();
  private selection: Highlight | undefined;
  private edgesDirty = false;

  constructor() {
    this.world.addChild(
      this.edgeLayer,
      this.highlightLayer,
      this.particleLayer,
      this.nodes.container,
    );
    // 初回のレイアウトが決まるまでは全ノードが原点に重なるので隠しておく
    this.world.visible = false;
  }

  reset(topology: Topology, look: GraphLook): void {
    this.graph.reset(topology, look);
    this.positions.clear();
    this.routes = new Map();
    this.nodes.clear();
    for (const node of this.graph.nodes) {
      this.addNode(node);
    }
    this.world.visible = false;
    this.setSelection(this.selection);
  }

  /** ノードを原点に足す。place は、大きさを受け取って置く場所を返す */
  addNode(node: TopologyNode, place?: (view: NodeView) => Point): void {
    const view = this.nodes.add(node);
    const point = place?.(view) ?? { x: 0, y: 0 };
    view.moveTo(point);
    this.positions.set(node.id, point);
  }

  setSelection(selection: Highlight | undefined): void {
    this.selection = selection;
    this.nodes.setSelection(selection);
    this.edgesDirty = true;
  }

  /** ノードの座標を書き換えたあとに呼ぶ。ノードの表示を合わせ、次のフレームで線を描き直す */
  syncNodes(): void {
    this.nodes.moveTo(this.positions);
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
}
