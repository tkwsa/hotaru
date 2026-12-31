import type { Point, TopologyEdge, TopologyNode } from "../model/topology.ts";
import { startNextTo } from "./free-place.ts";
import type { LayoutDirection } from "./layout-direction.ts";
import { nodeBoxes } from "./node-bounds.ts";
import type { Scene } from "./scene.ts";

/** 通信から見つかり、まだレイアウトで位置が決まっていない（仮置きの）ノード */
export class UnplacedNodes {
  readonly ids = new Set<string>();
  private readonly scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  /** node を route の相手の隣に仮置きする。settled は、動き終わったあとの座標 */
  add(
    node: TopologyNode,
    route: TopologyEdge,
    settled: ReadonlyMap<string, Point>,
    direction: LayoutDirection,
  ): void {
    const boxes = nodeBoxes(settled, this.scene.nodeViews);
    this.scene.addNode(node, startNextTo.bind(undefined, boxes, route, node.id, direction));
    this.ids.add(node.id);
  }

  /** 位置が決まったノードを外す */
  settle(ids: Iterable<string>): void {
    for (const id of ids) {
      this.ids.delete(id);
    }
  }
}
