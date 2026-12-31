import { Container } from "pixi.js";
import type { Highlight } from "../model/highlight.ts";
import type { NodeKinds } from "../model/node-kind.ts";
import { nodeEmphasis } from "../model/selection.ts";
import type { SlowRoutes } from "../model/slow-routes.ts";
import type { Point, TopologyNode } from "../model/topology.ts";
import { NodeView } from "./node.ts";

/** ノードの表示をまとめて持つ。あとから足したノードにも、今の強調と種類を付ける */
export class NodeLayer {
  readonly container = new Container();
  readonly views = new Map<string, NodeView>();
  private selection: Highlight | undefined;
  private kinds: NodeKinds = new Map();
  /** 普段より遅い経路の呼び出し先 */
  private slowTargets: ReadonlySet<string> = new Set();

  add(node: TopologyNode): NodeView {
    const view = new NodeView(node);
    view.setEmphasis(nodeEmphasis(this.selection, node.id));
    view.setKind(this.kinds.get(node.id));
    view.setSlow(this.slowTargets.has(node.id));
    this.views.set(node.id, view);
    this.container.addChild(view.container);
    return view;
  }

  clear(): void {
    for (const view of this.views.values()) {
      view.destroy();
    }
    this.views.clear();
  }

  setSelection(selection: Highlight | undefined): void {
    this.selection = selection;
    for (const [id, view] of this.views) {
      view.setEmphasis(nodeEmphasis(selection, id));
    }
  }

  setKinds(kinds: NodeKinds): void {
    this.kinds = kinds;
    for (const [id, view] of this.views) {
      view.setKind(kinds.get(id));
    }
  }

  setSlow(slow: SlowRoutes): void {
    const targets = new Set<string>();
    for (const { target } of slow.values()) {
      targets.add(target);
    }
    this.slowTargets = targets;
    for (const [id, view] of this.views) {
      view.setSlow(targets.has(id));
    }
  }

  moveTo(positions: ReadonlyMap<string, Point>): void {
    for (const [id, view] of this.views) {
      const point = positions.get(id);
      if (point !== undefined) {
        view.moveTo(point);
      }
    }
  }

  /** ノードの container は label にノード ID を持つ（NodeView 参照）。 */
  idAt(target: unknown): string | undefined {
    if (!(target instanceof Container) || target.parent !== this.container) {
      return undefined;
    }
    return this.views.has(target.label) ? target.label : undefined;
  }
}
