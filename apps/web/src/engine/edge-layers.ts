import { Container, Graphics } from "pixi.js";
import type { Highlight } from "../model/highlight.ts";
import { NO_SLOW_ROUTES, type SlowRoutes } from "../model/slow-routes.ts";
import { drawEdges } from "./edge.ts";
import type { EdgeSource } from "./edge-source.ts";
import { drawSlowEdges } from "./slow-edges.ts";

/** 接続線の表示。遅い経路の帯、線、強調した線の順に重ねる */
export class EdgeLayers {
  readonly container = new Container();
  private readonly slowLayer = new Graphics();
  private readonly edgeLayer = new Graphics();
  private readonly highlightLayer = new Graphics();
  private selection: Highlight | undefined;
  private slow = NO_SLOW_ROUTES;
  private isDirty = false;

  constructor() {
    this.container.addChild(this.slowLayer, this.edgeLayer, this.highlightLayer);
  }

  setSelection(selection: Highlight | undefined): void {
    this.selection = selection;
    this.isDirty = true;
  }

  setSlow(slow: SlowRoutes): void {
    this.slow = slow;
    this.isDirty = true;
  }

  markDirty(): void {
    this.isDirty = true;
  }

  /** 毎フレーム呼ぶ。変化があったときだけ描き直す */
  render(source: EdgeSource): void {
    if (!this.isDirty) {
      return;
    }
    this.isDirty = false;
    drawEdges(this.edgeLayer, this.highlightLayer, source, this.selection);
    drawSlowEdges(this.slowLayer, source, this.slow);
    this.slowLayer.alpha = this.edgeLayer.alpha;
  }
}
