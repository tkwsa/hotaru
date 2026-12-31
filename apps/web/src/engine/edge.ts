import type { Graphics } from "pixi.js";
import type { Highlight } from "../model/highlight.ts";
import {
  dimsOtherEdges,
  isEdgeFailed,
  isEdgeHighlighted,
  isEdgeInPart,
} from "../model/selection.ts";
import type { Point } from "../model/topology.ts";
import { type EdgePath, vertexAt } from "./edge-path.ts";
import { type EdgeSource, pathOf } from "./edge-source.ts";
import { SELECTION_COLOR, STATUS_COLORS } from "./status-colors.ts";
import { themeColor } from "./theme.ts";

type EdgeStyle = { width: number; color: string; alpha: number };
const EDGE_STYLE: EdgeStyle = { width: 2, color: themeColor("border"), alpha: 0.8 };
const HIGHLIGHTED_EDGE_STYLE: EdgeStyle = { width: 3, color: SELECTION_COLOR, alpha: 0.9 };
const FAILED_EDGE_STYLE: EdgeStyle = { width: 3, color: STATUS_COLORS.error, alpha: 0.6 };
/** 障害やトレースと関わりのない線と、絞り込みから外れた線の濃さ */
export const DIMMED_ALPHA = 0.35;
/** 矢印の大きさ。線の太さに対する倍率 */
const ARROW_LENGTH = 5;
/** 矢印の幅の半分。長さに対する割合 */
const ARROW_HALF_WIDTH = 0.5;

const vertex: Point = { x: 0, y: 0 };
const tip: Point = { x: 0, y: 0 };

/**
 * サービス間の接続線を、折れ点を通る折れ線で描く。呼び出し先の側に矢印を付けるので、互いに呼び合う
 * サービスでは両端に付く。複数の線を 1 つの Graphics にまとめて描画コストを抑える
 */
function drawEdge(graphics: Graphics, path: EdgePath, { width, color, alpha }: EdgeStyle): void {
  const last = path.route.length + 1;
  vertexAt(path, 0, vertex);
  graphics.moveTo(vertex.x, vertex.y);
  for (let i = 1; i < last; i++) {
    vertexAt(path, i, vertex);
    graphics.lineTo(vertex.x, vertex.y);
  }
  vertexAt(path, last, tip);
  const length = Math.hypot(tip.x - vertex.x, tip.y - vertex.y) || 1;
  // 最後の区間が矢印より短いときは、形を保ったまま区間の長さまで縮める
  const arrowLength = Math.min(ARROW_LENGTH * width, length);
  const ux = (tip.x - vertex.x) / length;
  const uy = (tip.y - vertex.y) / length;
  // 半透明の線と矢印が重なって濃くならないよう、線は矢印の根元で止める
  const baseX = tip.x - ux * arrowLength;
  const baseY = tip.y - uy * arrowLength;
  graphics.lineTo(baseX, baseY).stroke({ width, color, alpha });
  const sideX = -uy * ARROW_HALF_WIDTH * arrowLength;
  const sideY = ux * ARROW_HALF_WIDTH * arrowLength;
  graphics
    .poly([tip.x, tip.y, baseX + sideX, baseY + sideY, baseX - sideX, baseY - sideY])
    .fill({ color, alpha });
}

/** 全ての接続線を描き直す。選択に関わる線は強調用のレイヤーにも重ねて描く */
export function drawEdges(
  edgeLayer: Graphics,
  highlightLayer: Graphics,
  source: EdgeSource,
  selection: Highlight | undefined,
): void {
  edgeLayer.clear();
  highlightLayer.clear();
  edgeLayer.alpha = dimsOtherEdges(selection) ? DIMMED_ALPHA : 1;
  for (const edge of source.graph.edges) {
    const path = pathOf(source, edge);
    if (path === undefined) {
      continue;
    }
    drawEdge(edgeLayer, path, EDGE_STYLE);
    if (isEdgeHighlighted(selection, edge)) {
      const isFailed = isEdgeFailed(selection, edge);
      drawEdge(highlightLayer, path, isFailed ? FAILED_EDGE_STYLE : HIGHLIGHTED_EDGE_STYLE);
    } else if (isEdgeInPart(selection, edge)) {
      drawEdge(highlightLayer, path, EDGE_STYLE);
    }
  }
}
