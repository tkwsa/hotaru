import type { TopologyEdge } from "../model/topology.ts";
import type { Bounds, Viewport } from "./camera.ts";
import { type LayoutResult, layeredLayout, layoutNodesOf } from "./layout.ts";
import { directionFor } from "./layout-direction.ts";
import { planLayout, startNextTo } from "./layout-plan.ts";
import { LayoutRunner } from "./layout-runner.ts";
import { LayoutTransition } from "./layout-transition.ts";
import { nodeBounds } from "./node-bounds.ts";
import type { Scene } from "./scene.ts";

/** ELK でノードを配置する。新しいノードは隣に仮置きし、少し待ってまとめて再レイアウトする。
 * 2 回目以降の配置は確定済みノードの重心に揃え、アニメーションで動かす。 */
export class LayoutScheduler {
  private readonly scene: Scene;
  private readonly screen: Viewport;
  private readonly onLaidOut: (bounds: Bounds | undefined) => void;
  private readonly transition = new LayoutTransition();
  private readonly runner = new LayoutRunner(this.compute.bind(this), this.apply.bind(this));
  /** 通信から見つかり、まだレイアウトで位置が決まっていない（仮置きの）ノード */
  private readonly unplacedNodes = new Set<string>();
  private direction = directionFor({ width: 0, height: 0 });
  private heldId: string | undefined;
  private hasLaidOut = false;

  constructor(scene: Scene, screen: Viewport, onLaidOut: (bounds: Bounds | undefined) => void) {
    this.scene = scene;
    this.screen = screen;
    this.onLaidOut = onLaidOut;
  }

  /** トポロジーを置き換えたあとに呼ぶ。最初から配置し直す */
  restart(): void {
    this.unplacedNodes.clear();
    this.hasLaidOut = false;
    this.runner.run();
  }

  /** 画面の大きさが変わったあとに呼ぶ。並べる向きが変わるなら配置し直し、変わらなければ収め直す */
  adaptToScreen(): void {
    if (directionFor(this.screen) !== this.direction) {
      this.runner.run();
    } else {
      this.onLaidOut(nodeBounds(this.scene.positions, this.scene.nodeViews));
    }
  }

  /** 初めて見えたサービスや経路を描画に加え、少し待ってからまとめて再レイアウトする。 */
  include(route: TopologyEdge): void {
    const change = this.scene.graph.include(route);
    if (!change.addedEdge) {
      return;
    }
    for (const id of change.addedNodes) {
      this.scene.addNode(id, id, startNextTo(this.scene.positions, route, id, this.direction));
      this.unplacedNodes.add(id);
    }
    this.scene.markEdgesDirty();
    this.runner.runSoon();
  }

  /** アニメーションを 1 フレーム進める。ノードが動いたら true */
  readonly step = this.transition.step.bind(this.transition);

  /** ドラッグ中のノードは、動いている途中でもアニメーションから外し、再レイアウトでも動かさない */
  hold(nodeId: string | undefined): void {
    this.heldId = nodeId;
    const point = nodeId === undefined ? undefined : this.scene.positions.get(nodeId);
    if (point !== undefined) {
      this.transition.cancel(point);
    }
  }

  readonly dispose = this.runner.dispose.bind(this.runner);

  private compute(): Promise<LayoutResult> {
    this.direction = directionFor(this.screen);
    const nodes = layoutNodesOf(this.scene.nodeViews);
    return layeredLayout(nodes, [...this.scene.graph.edges], this.direction);
  }

  private apply(layout: LayoutResult): void {
    // 初回は一気に置くので、ドラッグ中のノードも含める（除くとトポロジー差し替え直後に原点に残る）
    const held = this.hasLaidOut ? this.heldId : undefined;
    const { positions } = this.scene;
    const plan = planLayout(layout.positions, positions, this.unplacedNodes, this.hasLaidOut, held);
    // レイアウトの計算中に見つかったノードは、まだ仮置きのまま（次の再レイアウトで決まる）
    for (const id of layout.positions.keys()) {
      this.unplacedNodes.delete(id);
    }
    if (this.hasLaidOut) {
      this.transition.start(plan.moves);
    } else {
      this.transition.jump(plan.moves);
      this.scene.world.visible = true;
      this.hasLaidOut = true;
    }
    this.scene.setRoutes(layout.routes);
    this.scene.syncNodes();
    this.onLaidOut(nodeBounds(plan.targets, this.scene.nodeViews));
  }
}
