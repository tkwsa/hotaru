import { Container, Graphics, Rectangle, Text } from "pixi.js";
import type { PeerKind } from "../model/node-kind.ts";
import type { NodeEmphasis } from "../model/selection.ts";
import type { Point, TopologyNode } from "../model/topology.ts";
import { drawBadge } from "./node-badge.ts";
import { SELECTION_COLOR, STATUS_COLORS } from "./status-colors.ts";
import { themeColor } from "./theme.ts";

const MIN_NODE_WIDTH = 140;
const NODE_PADDING_X = 16;
const NODE_HEIGHT = 44;
const NODE_RADIUS = 10;
/** 種類の印は右上の角に掛けて置く。左上だと、左から届く線の矢印に重なる */
const BADGE_INSET = 6;
const NODE_FILL = themeColor("surface");
const NODE_STROKE = themeColor("secondary");
const STROKES: Record<NodeEmphasis, string> = {
  normal: NODE_STROKE,
  selected: SELECTION_COLOR,
  cause: STATUS_COLORS.error,
  dimmed: NODE_STROKE,
};
const DIMMED_ALPHA = 0.35;
const LABEL_COLOR = themeColor("foreground");
// ズームしてもラベルがぼやけないよう、画面解像度より高めに描いておく
const LABEL_RESOLUTION_SCALE = 2;

/** サービスを表す角丸の四角形とラベル。container の position がノード中心。 */
export class NodeView {
  readonly container = new Container();
  readonly width: number;
  readonly height = NODE_HEIGHT;
  readonly radius = NODE_RADIUS;
  private readonly box = new Graphics();
  private readonly badge = new Graphics();
  private readonly label: Text;
  private emphasis: NodeEmphasis | undefined;
  private kind: PeerKind | undefined;

  constructor(node: TopologyNode) {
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
    this.setEmphasis("normal");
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
    // 下の線が透けないよう、塗りは薄くしない
    const alpha = emphasis === "dimmed" ? DIMMED_ALPHA : 1;
    this.label.alpha = alpha;
    this.badge.alpha = alpha;
    this.box
      .clear()
      .roundRect(-this.width / 2, -this.height / 2, this.width, this.height, this.radius)
      .fill({ color: NODE_FILL })
      .stroke({ width: 2, color: STROKES[emphasis], alpha });
  }
}
