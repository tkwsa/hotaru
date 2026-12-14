import { Container, Graphics, Text } from "pixi.js";
import type { Point, TopologyNode } from "../model/topology.ts";

const MIN_NODE_WIDTH = 140;
const NODE_PADDING_X = 16;
const NODE_HEIGHT = 44;
const NODE_RADIUS = 10;
const NODE_FILL = 0x161a33;
const NODE_STROKE = 0x5b6bd8;
const LABEL_COLOR = 0xe6e8f5;

/** サービスを表す角丸の四角形とラベル。position はノード中心。 */
export function createNodeView(node: TopologyNode, position: Point): Container {
  const view = new Container();
  view.label = node.id;
  view.position.set(position.x, position.y);

  const label = new Text({
    text: node.label,
    style: { fill: LABEL_COLOR, fontSize: 14, fontFamily: "ui-monospace, monospace" },
  });
  label.anchor.set(0.5);

  const width = Math.max(MIN_NODE_WIDTH, label.width + NODE_PADDING_X * 2);
  const box = new Graphics()
    .roundRect(-width / 2, -NODE_HEIGHT / 2, width, NODE_HEIGHT, NODE_RADIUS)
    .fill({ color: NODE_FILL })
    .stroke({ width: 2, color: NODE_STROKE });

  view.addChild(box, label);
  return view;
}
