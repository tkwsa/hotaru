import type { Graphics } from "pixi.js";
import type { Point } from "../model/topology.ts";

const EDGE_COLOR = 0x3a4170;
const EDGE_WIDTH = 2;

/** サービス間の接続線を描く。複数の線を 1 つの Graphics にまとめて描画コストを抑える。 */
export function drawEdge(graphics: Graphics, from: Point, to: Point): void {
  graphics.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({
    width: EDGE_WIDTH,
    color: EDGE_COLOR,
    alpha: 0.8,
  });
}
