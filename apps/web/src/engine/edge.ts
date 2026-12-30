import type { Graphics, StrokeStyle } from "pixi.js";
import { type Highlight, isEdgeFailed, isEdgeHighlighted } from "../model/selection.ts";
import { edgeKey, type Point, type TopologyEdge } from "../model/topology.ts";
import { type EdgeRoute, STRAIGHT, vertexAt } from "./edge-path.ts";
import { SELECTION_COLOR, STATUS_COLORS } from "./status-colors.ts";
import { themeColor } from "./theme.ts";

export const EDGE_STYLE: StrokeStyle = { width: 2, color: themeColor("border"), alpha: 0.8 };
export const HIGHLIGHTED_EDGE_STYLE: StrokeStyle = { width: 3, color: SELECTION_COLOR, alpha: 0.9 };
const FAILED_EDGE_STYLE: StrokeStyle = { width: 3, color: STATUS_COLORS.error, alpha: 0.6 };
/** 障害やトレースと関わりのない線の濃さ */
const DIMMED_ALPHA = 0.35;

/** 接続線を描くのに使うもの。Scene がそのまま当てはまる */
export type EdgeSource = {
  graph: { edges: Iterable<TopologyEdge> };
  positions: ReadonlyMap<string, Point>;
  routes: ReadonlyMap<string, EdgeRoute>;
};

const vertex: Point = { x: 0, y: 0 };

/** source → target の線の経路。折れ点が無ければ直線 */
export function routeOf(
  routes: ReadonlyMap<string, EdgeRoute>,
  source: string,
  target: string,
): EdgeRoute {
  return routes.get(edgeKey(source, target)) ?? STRAIGHT;
}

/** サービス間の接続線を、折れ点を通る折れ線で描く。複数の線を 1 つの Graphics にまとめて描画コストを抑える */
export function drawEdge(
  graphics: Graphics,
  from: Point,
  to: Point,
  route: EdgeRoute,
  style = EDGE_STYLE,
): void {
  graphics.moveTo(from.x, from.y);
  for (let i = 1; i <= route.length + 1; i++) {
    vertexAt(from, to, route, i, vertex);
    graphics.lineTo(vertex.x, vertex.y);
  }
  graphics.stroke(style);
}

/** 全ての接続線を描き直す。選択に関わる線は強調用のレイヤーにも重ねて描く */
export function drawEdges(
  edgeLayer: Graphics,
  highlightLayer: Graphics,
  { graph, positions, routes }: EdgeSource,
  selection: Highlight | undefined,
): void {
  edgeLayer.clear();
  highlightLayer.clear();
  const isFocused = selection?.kind === "incident" || selection?.kind === "trace";
  edgeLayer.alpha = isFocused ? DIMMED_ALPHA : 1;
  for (const edge of graph.edges) {
    const from = positions.get(edge.source);
    const to = positions.get(edge.target);
    if (from === undefined || to === undefined) {
      continue;
    }
    const route = routeOf(routes, edge.source, edge.target);
    drawEdge(edgeLayer, from, to, route);
    if (isEdgeHighlighted(selection, edge)) {
      const isFailed = isEdgeFailed(selection, edge);
      const style = isFailed ? FAILED_EDGE_STYLE : HIGHLIGHTED_EDGE_STYLE;
      drawEdge(highlightLayer, from, to, route, style);
    }
  }
}
