import type { Point, TopologyEdge, TopologyNode } from "../model/topology.ts";
import { startNextTo } from "./free-place.ts";
import type { LayoutDirection } from "./layout-direction.ts";
import { nodeBoxes } from "./node-bounds.ts";
import type { Scene } from "./scene.ts";

/** 通信から見つかり、まだレイアウトで位置が決まっていない（仮置きの）ノード */
export class UnplacedNodes {
  /** 値は、見つけたときの経路 */
  private readonly routes = new Map<string, TopologyEdge>();
  private readonly scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  get ids(): Iterable<string> {
    return this.routes.keys();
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
    this.routes.set(node.id, route);
  }

  /** 位置が決まったノードを外す */
  settle(ids: Iterable<string>): void {
    for (const id of ids) {
      this.routes.delete(id);
    }
  }

  clear(): void {
    this.routes.clear();
  }

  /** ほかのノードが一気に動いたあと、その隣に仮置きし直す */
  placeAgain(direction: LayoutDirection): void {
    const { positions, nodeViews } = this.scene;
    const placed = new Map(positions);
    for (const id of this.routes.keys()) {
      placed.delete(id);
    }
    for (const [id, route] of this.routes) {
      const view = nodeViews.get(id);
      const point = positions.get(id);
      if (view !== undefined && point !== undefined) {
        const boxes = nodeBoxes(placed, nodeViews);
        Object.assign(point, startNextTo(boxes, route, id, direction, view));
        placed.set(id, point);
      }
    }
  }
}
