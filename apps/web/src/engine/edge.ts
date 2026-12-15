import type { Graphics, StrokeStyle } from "pixi.js";
import type { Point } from "../model/topology.ts";
import { SELECTION_COLOR } from "./status-colors.ts";
import { themeColor } from "./theme.ts";

export const EDGE_STYLE: StrokeStyle = { width: 2, color: themeColor("border"), alpha: 0.8 };
export const HIGHLIGHTED_EDGE_STYLE: StrokeStyle = { width: 3, color: SELECTION_COLOR, alpha: 0.9 };

/** サービス間の接続線を描く。複数の線を 1 つの Graphics にまとめて描画コストを抑える。 */
export function drawEdge(graphics: Graphics, from: Point, to: Point, style = EDGE_STYLE): void {
  graphics.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke(style);
}
