import type { Graphics, StrokeStyle } from "pixi.js";
import { isEdgeHighlighted, type Selection } from "../model/selection.ts";
import { edgeKey, type Point, type TopologyEdge } from "../model/topology.ts";
import { type EdgeRoute, STRAIGHT, vertexAt } from "./edge-path.ts";
import { SELECTION_COLOR } from "./status-colors.ts";
import { themeColor } from "./theme.ts";

export const EDGE_STYLE: StrokeStyle = { width: 2, color: themeColor("border"), alpha: 0.8 };
export const HIGHLIGHTED_EDGE_STYLE: StrokeStyle = { width: 3, color: SELECTION_COLOR, alpha: 0.9 };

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
  selection: Selection | undefined,
): void {
  edgeLayer.clear();
  highlightLayer.clear();
  for (const edge of graph.edges) {
    const from = positions.get(edge.source);
    const to = positions.get(edge.target);
    if (from === undefined || to === undefined) {
      continue;
    }
    const route = routeOf(routes, edge.source, edge.target);
    drawEdge(edgeLayer, from, to, route);
    if (isEdgeHighlighted(selection, edge)) {
      drawEdge(highlightLayer, from, to, route, HIGHLIGHTED_EDGE_STYLE);
    }
  }
}
