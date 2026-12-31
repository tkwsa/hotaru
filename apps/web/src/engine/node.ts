import { Container, Graphics, Rectangle, Text } from "pixi.js";
import type { PeerKind } from "../model/node-kind.ts";
import type { NodeEmphasis } from "../model/selection.ts";
import type { Point, TopologyNode } from "../model/topology.ts";
import { drawBadge } from "./node-badge.ts";
import { drawBox } from "./node-box.ts";
import { lookOf } from "./node-look.ts";
import { themeColor } from "./theme.ts";

const MIN_NODE_WIDTH = 140;
const NODE_PADDING_X = 16;
const NODE_HEIGHT = 44;
const NODE_RADIUS = 10;
/** 種類の印は右上の角に掛けて置く。左上だと、左から届く線の矢印に重なる */
const BADGE_INSET = 6;
const LABEL_COLOR = themeColor("foreground");
// ズームしてもラベルがぼやけないよう、画面解像度より高めに描いておく
const LABEL_RESOLUTION_SCALE = 2;

/** サービスを表す角丸の四角形とラベル。1 つの相手とは限らないノードは点線で囲む。container の position がノード中心。 */
export class NodeView {
  readonly container = new Container();
  readonly width: number;
  readonly height = NODE_HEIGHT;
  readonly radius = NODE_RADIUS;
  private readonly box = new Graphics();
  private readonly badge = new Graphics();
  private readonly label: Text;
  private readonly isDashed: boolean;
  private emphasis: NodeEmphasis = "normal";
  private isSlow = false;
  private kind: PeerKind | undefined;

  constructor(node: TopologyNode) {
    this.isDashed = node.isGroup === true;
    this.container.label = node.id;
    this.container.eventMode = "static";
    this.container.cursor = "pointer";
    this.container.interactiveChildren = false;

    this.label = new Text({
      text: node.label,
      style: { fill: LABEL_COLOR, fontSize: 14, fontFamily: "ui-monospace, monospace" },
      resolution: window.devicePixelRatio * LABEL_RESOLUTION_SCALE,
    });
    this.label.anchor.set(0.5);

    this.width = Math.max(MIN_NODE_WIDTH, this.label.width + NODE_PADDING_X * 2);
    // 子要素の当たり判定を切っているので、ノード全体をクリック・ドラッグの対象にする
    this.container.hitArea = new Rectangle(
      -this.width / 2,
      -this.height / 2,
      this.width,
      this.height,
    );
    this.badge.position.set(this.width / 2 - BADGE_INSET, -this.height / 2);
    this.draw();
    this.container.addChild(this.box, this.label, this.badge);
  }

  moveTo(position: Point): void {
    this.container.position.set(position.x, position.y);
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }

  setKind(kind: PeerKind | undefined): void {
    if (kind !== this.kind) {
      this.kind = kind;
      drawBadge(this.badge, kind);
    }
  }

  setEmphasis(emphasis: NodeEmphasis): void {
    if (emphasis === this.emphasis) {
      return;
    }
    this.emphasis = emphasis;
    this.draw();
  }

  setSlow(isSlow: boolean): void {
    if (isSlow !== this.isSlow) {
      this.isSlow = isSlow;
      this.draw();
    }
  }

  private draw(): void {
    const { color, alpha } = lookOf(this.emphasis, this.isSlow);
    this.label.alpha = alpha;
    this.badge.alpha = alpha;
    drawBox(this.box, this, { color, alpha, isDashed: this.isDashed });
  }
}
