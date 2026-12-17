import type { TopologyEdge } from "../model/topology.ts";
import type { Bounds } from "./camera.ts";
import { type LayoutResult, layeredLayout, layoutNodesOf } from "./layout.ts";
import { planLayout, reportLayoutError, startNextTo } from "./layout-plan.ts";
import { LayoutTransition } from "./layout-transition.ts";
import { nodeBounds } from "./node-bounds.ts";
import type { Scene } from "./scene.ts";

const RELAYOUT_DELAY_MS = 250;

/** ELK でノードを配置する。新しいノードは隣に仮置きし、少し待ってまとめて再レイアウトする。
 * 2 回目以降の配置は確定済みノードの重心に揃え、アニメーションで動かす。 */
export class LayoutScheduler {
  private readonly scene: Scene;
  private readonly onLaidOut: (bounds: Bounds | undefined) => void;
  private readonly transition = new LayoutTransition();
  /** 通信から見つかり、まだレイアウトで位置が決まっていない（仮置きの）ノード */
  private readonly unplacedNodes = new Set<string>();
  private heldId: string | undefined;
  private disposed = false;
  private hasLaidOut = false;
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(scene: Scene, onLaidOut: (bounds: Bounds | undefined) => void) {
    this.scene = scene;
    this.onLaidOut = onLaidOut;
  }

  /** トポロジーを置き換えたあとに呼ぶ。最初から配置し直す */
  restart(): void {
    this.unplacedNodes.clear();
    this.hasLaidOut = false;
    this.relayout();
  }

  /** 初めて見えたサービスや経路を描画に加え、少し待ってからまとめて再レイアウトする。 */
  include(route: TopologyEdge): void {
    const change = this.scene.graph.include(route);
    if (!change.addedEdge) {
      return;
    }
    for (const id of change.addedNodes) {
      this.scene.addNode(id, id, startNextTo(this.scene.positions, route, id));
      this.unplacedNodes.add(id);
    }
    this.scene.markEdgesDirty();
    clearTimeout(this.timer);
    this.timer = setTimeout(this.relayout.bind(this), RELAYOUT_DELAY_MS);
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

  /** 計算中や、このあと計算したレイアウトの結果は適用しない */
  dispose(): void {
    this.disposed = true;
    clearTimeout(this.timer);
  }

  private relayout(): void {
    const generation = ++this.generation;
    layeredLayout(layoutNodesOf(this.scene.nodeViews), [...this.scene.graph.edges]).then(
      this.applyIfCurrent.bind(this, generation),
      reportLayoutError,
    );
  }

  private applyIfCurrent(generation: number, layout: LayoutResult): void {
    if (this.disposed || generation !== this.generation) {
      return;
    }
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
