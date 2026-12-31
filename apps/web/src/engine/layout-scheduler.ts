import type { TopologyEdge } from "../model/topology.ts";
import type { Viewport } from "./camera.ts";
import type { LayoutEvents } from "./first-layout.ts";
import type { LayoutResult } from "./layout.ts";
import { directionFor } from "./layout-direction.ts";
import { planLayout } from "./layout-plan.ts";
import { LayoutRunner } from "./layout-runner.ts";
import { LayoutTransition } from "./layout-transition.ts";
import type { Scene } from "./scene.ts";
import { layoutScene } from "./scene-layout.ts";
import { UnplacedNodes } from "./unplaced-nodes.ts";

/** ノードを配置する。新しいノードは隣に仮置きし、少し待ってまとめて再レイアウトする。
 * 2 回目以降の配置は確定済みノードの重心に揃え、アニメーションで動かす。 */
export class LayoutScheduler {
  private readonly scene: Scene;
  private readonly screen: Viewport;
  private readonly onLaidOut: LayoutEvents["onLaidOut"];
  readonly transition = new LayoutTransition();
  readonly runner: LayoutRunner;
  private readonly unplaced: UnplacedNodes;
  private direction = directionFor({ width: 0, height: 0 });
  private heldId: string | undefined;
  private hasLaidOut = false;

  constructor(scene: Scene, screen: Viewport, { onLaidOut, onFailed }: LayoutEvents) {
    this.scene = scene;
    this.unplaced = new UnplacedNodes(scene);
    this.screen = screen;
    this.onLaidOut = onLaidOut;
    this.runner = new LayoutRunner(this.compute.bind(this), this.apply.bind(this), onFailed);
  }

  /** トポロジーを置き換えたあとに呼ぶ。最初から配置し直す */
  restart(): void {
    this.unplaced.clear();
    this.hasLaidOut = false;
    this.runner.run();
  }

  /** 画面の大きさが変わったあとに呼ぶ。並べる向きが変わるなら配置し直し、変わらなければ収め直す */
  adaptToScreen(): void {
    if (directionFor(this.screen) !== this.direction) {
      this.runner.run();
      return;
    }
    this.onLaidOut(this.transition.settled(this.scene.positions));
  }

  /** 初めて見えたサービスや経路を描画に加え、少し待ってからまとめて再レイアウトする。 */
  include(route: TopologyEdge): void {
    const change = this.scene.graph.include(route);
    if (!change.addedEdge && change.addedNodes.length === 0) {
      return;
    }
    for (const node of change.addedNodes) {
      const settled = this.transition.settled(this.scene.positions);
      this.unplaced.add(node, route, settled, this.direction);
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

  private compute(): Promise<LayoutResult> {
    this.direction = directionFor(this.screen);
    return layoutScene(this.scene, this.direction);
  }

  private apply(layout: LayoutResult): void {
    // 初回は一気に置くので、ドラッグ中のノードも含める（除くとトポロジー差し替え直後に原点に残る）
    const held = this.hasLaidOut ? this.heldId : undefined;
    const { positions } = this.scene;
    const plan = planLayout(layout.positions, positions, this.unplaced.ids, this.hasLaidOut, held);
    // レイアウトの計算中に見つかったノードは、まだ仮置きのまま（次の再レイアウトで決まる）
    this.unplaced.settle(layout.positions.keys());
    if (this.hasLaidOut) {
      this.transition.start(plan.moves);
    } else {
      this.transition.jump(plan.moves);
      this.unplaced.placeAgain(this.direction);
      this.scene.world.visible = true;
      this.hasLaidOut = true;
    }
    this.scene.setRoutes(layout.routes);
    this.scene.syncNodes();
    // ドラッグ中のノードは動かないので、plan の移動先ではなく実際に落ち着く座標を渡す
    this.onLaidOut(this.transition.settled(positions));
  }
}
