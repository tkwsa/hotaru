import type { ELK } from "elkjs/lib/elk.bundled.js";
import type { Point, TopologyEdge } from "../model/topology.ts";
import type { EdgeRoute } from "./edge-path.ts";
import { routesOf } from "./elk-routes.ts";
import type { LayoutDirection } from "./layout-direction.ts";

export type LayoutNode = { id: string; width: number; height: number };

let elkInstance: Promise<ELK> | undefined;

/** ELK は 1 MB を超えるため、最初のレイアウト時に読み込んで初期表示のバンドルから外す。 */
function loadElk(): Promise<ELK> {
  elkInstance ??= import("elkjs/lib/elk.bundled.js").then(function createElk({ default: Elk }) {
    return new Elk();
  });
  return elkInstance;
}

const LAYOUT_OPTIONS = {
  "elk.algorithm": "layered",
  "elk.edgeRouting": "POLYLINE",
  "elk.spacing.componentComponent": "80",
};
/** 上から下に並べるのは狭い画面なので、幅を取る間隔を詰めて、そのぶん大きく見せる */
const DIRECTION_OPTIONS: Record<LayoutDirection, Record<string, string>> = {
  RIGHT: {
    "elk.direction": "RIGHT",
    "elk.spacing.nodeNode": "48",
    "elk.layered.spacing.nodeNodeBetweenLayers": "140",
  },
  DOWN: {
    "elk.direction": "DOWN",
    "elk.spacing.nodeNode": "24",
    "elk.layered.spacing.nodeNodeBetweenLayers": "90",
  },
};

/** ノード中心のワールド座標と、接続線の折れ点（キーは edgeKey） */
export type LayoutResult = {
  positions: ReadonlyMap<string, Point>;
  routes: ReadonlyMap<string, EdgeRoute>;
};

/**
 * ELK の layered アルゴリズムで、呼び出し元から呼び出し先へ direction の向きに配置する。
 * 層をまたぐ線は、途中のノードを避ける折れ点も受け取る。
 */
export async function layeredLayout(
  nodes: readonly LayoutNode[],
  edges: readonly TopologyEdge[],
  direction: LayoutDirection,
): Promise<LayoutResult> {
  // ELK は渡したノードに座標を書き込むので、呼び出し元のオブジェクトは渡さない
  const children: LayoutNode[] = [];
  const nodeIds = new Set<string>();
  for (const { id, width, height } of nodes) {
    children.push({ id, width, height });
    nodeIds.add(id);
  }
  const elkEdges = [];
  for (const edge of edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
      elkEdges.push({ id: `e${elkEdges.length}`, sources: [edge.source], targets: [edge.target] });
    }
  }
  const elk = await loadElk();
  const result = await elk.layout({
    id: "root",
    layoutOptions: { ...LAYOUT_OPTIONS, ...DIRECTION_OPTIONS[direction] },
    children,
    edges: elkEdges,
  });

  const positions = new Map<string, Point>();
  for (const child of result.children ?? []) {
    const width = child.width ?? 0;
    const height = child.height ?? 0;
    positions.set(child.id, { x: (child.x ?? 0) + width / 2, y: (child.y ?? 0) + height / 2 });
  }
  return { positions, routes: routesOf(result.edges ?? [], positions, children, direction) };
}

type LayoutScene = {
  nodeViews: ReadonlyMap<string, { width: number; height: number }>;
  graph: { edges: Iterable<TopologyEdge> };
};

/** 描画しているノードを、描画上の大きさで配置する */
export function layoutScene(
  { nodeViews, graph }: LayoutScene,
  direction: LayoutDirection,
): Promise<LayoutResult> {
  const nodes: LayoutNode[] = [];
  for (const [id, { width, height }] of nodeViews) {
    nodes.push({ id, width, height });
  }
  return layeredLayout(nodes, [...graph.edges], direction);
}
