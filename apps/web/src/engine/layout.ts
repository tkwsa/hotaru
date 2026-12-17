import type { ELK } from "elkjs/lib/elk.bundled.js";
import type { Point, TopologyEdge } from "../model/topology.ts";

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
  "elk.direction": "RIGHT",
  "elk.edgeRouting": "POLYLINE",
  "elk.spacing.nodeNode": "48",
  "elk.layered.spacing.nodeNodeBetweenLayers": "140",
  "elk.spacing.componentComponent": "80",
};

/**
 * ELK の layered アルゴリズムで、呼び出し元（左）から呼び出し先（右）へ流れる向きに配置する。
 * 戻り値はノード中心のワールド座標。
 */
export async function layeredLayout(
  nodes: readonly LayoutNode[],
  edges: readonly TopologyEdge[],
): Promise<Map<string, Point>> {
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
    layoutOptions: LAYOUT_OPTIONS,
    children,
    edges: elkEdges,
  });

  const positions = new Map<string, Point>();
  for (const child of result.children ?? []) {
    const width = child.width ?? 0;
    const height = child.height ?? 0;
    positions.set(child.id, { x: (child.x ?? 0) + width / 2, y: (child.y ?? 0) + height / 2 });
  }
  return positions;
}

/**
 * 新しいレイアウトを平行移動して、前のレイアウトから残っているノード群の中心に揃える。
 * ELK は毎回左上原点で座標を返すため、そのままだとノード追加のたびに図全体がずれて見える。
 */
export function alignToPrevious(
  next: ReadonlyMap<string, Point>,
  previous: ReadonlyMap<string, Point>,
): Map<string, Point> {
  let count = 0;
  let dx = 0;
  let dy = 0;
  for (const [id, point] of next) {
    const before = previous.get(id);
    if (before === undefined) {
      continue;
    }
    dx += before.x - point.x;
    dy += before.y - point.y;
    count += 1;
  }
  if (count === 0) {
    return new Map(next);
  }
  const offsetX = dx / count;
  const offsetY = dy / count;
  const aligned = new Map<string, Point>();
  for (const [id, point] of next) {
    aligned.set(id, { x: point.x + offsetX, y: point.y + offsetY });
  }
  return aligned;
}

/** ELK に渡すノード（ID と描画上の大きさ） */
export function layoutNodesOf(views: ReadonlyMap<string, { width: number; height: number }>) {
  const nodes: LayoutNode[] = [];
  for (const [id, view] of views) {
    nodes.push({ id, width: view.width, height: view.height });
  }
  return nodes;
}
