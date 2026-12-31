import { edgeKey, type Point, type TopologyEdge } from "../model/topology.ts";
import type { EdgeRoute } from "./bend.ts";
import { isApart, isClear, type Placed } from "./circle-room.ts";
import type { LayoutNode, LayoutResult } from "./layout.ts";
import type { LayoutDirection } from "./layout-direction.ts";

/** いちばん小さい円の半径。線が短すぎると、光の玉の動きが見えない */
const MIN_RADIUS = 280;
const GROWTH = 1.1;
/**
 * 画面の形に合わせてつぶす割合と、最初のノードを置く角度。clearRadius は、線がノードを避けるために広げてよい半径。
 * これより広げると、画面に収めたときに名前が読めない
 */
type Shape = { x: number; y: number; start: number; clearRadius: number };
const SHAPES: Record<LayoutDirection, Shape> = {
  RIGHT: { x: 1, y: 0.6, start: Math.PI, clearRadius: 900 },
  DOWN: { x: 0.6, y: 1, start: -Math.PI / 2, clearRadius: 600 },
};
/** 行きと帰りの線を、両端を結ぶ直線からずらす長さ。向きが逆なので、反対側に分かれる */
const PAIR_OFFSET = 10;
const PAIR_ROUTE: EdgeRoute = [
  { t: 0.25, n: PAIR_OFFSET },
  { t: 0.75, n: PAIR_OFFSET },
];

/** ノードを名前の順に円形（画面に合わせた楕円）に並べる。間に別のノードが入らないので、線をまっすぐ引ける */
export function circleLayout(
  nodes: readonly LayoutNode[],
  edges: readonly TopologyEdge[],
  direction: LayoutDirection,
): LayoutResult {
  const sorted = nodes.toSorted(byId);
  const placed = spread(sorted, direction);
  const positions = new Map<string, Point>();
  for (const { node, point } of placed) {
    positions.set(node.id, point);
  }
  return { positions, routes: pairRoutes(edges) };
}

/** ノードが重ならない、いちばん小さい円に置く。広げすぎずに線もノードを避けられるなら、そこまで広げる */
function spread(nodes: readonly LayoutNode[], direction: LayoutDirection): Placed[] {
  let radius = MIN_RADIUS;
  let apart = placeAt(nodes, radius, direction);
  while (!isApart(apart)) {
    radius *= GROWTH;
    apart = placeAt(nodes, radius, direction);
  }
  for (; radius <= SHAPES[direction].clearRadius; radius *= GROWTH) {
    const placed = placeAt(nodes, radius, direction);
    if (isClear(placed)) {
      return placed;
    }
  }
  return apart;
}

function byId(a: LayoutNode, b: LayoutNode): number {
  return a.id < b.id ? -1 : 1;
}

function placeAt(nodes: readonly LayoutNode[], radius: number, direction: LayoutDirection) {
  const { x, y, start } = SHAPES[direction];
  return nodes.map(function place(node, index): Placed {
    const angle = start + (index / nodes.length) * Math.PI * 2;
    return {
      node,
      point: { x: Math.cos(angle) * radius * x, y: Math.sin(angle) * radius * y },
    };
  });
}

/** 互いに呼び合う 2 つの線は、重ならないように左右に分ける */
function pairRoutes(edges: readonly TopologyEdge[]): Map<string, EdgeRoute> {
  const keys = new Set<string>();
  for (const { source, target } of edges) {
    keys.add(edgeKey(source, target));
  }
  const routes = new Map<string, EdgeRoute>();
  for (const { source, target } of edges) {
    if (keys.has(edgeKey(target, source))) {
      routes.set(edgeKey(source, target), PAIR_ROUTE);
    }
  }
  return routes;
}
