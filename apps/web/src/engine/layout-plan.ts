import type { Point, TopologyEdge } from "../model/topology.ts";
import { alignToPrevious } from "./layout.ts";

const NEW_NODE_OFFSET = 200;

export type LayoutMove = { point: Point; to: Point };

export type LayoutPlan = {
  /** 各ノードの移動先（ワールド座標） */
  targets: ReadonlyMap<string, Point>;
  /** 実際に動かす点。座標が無いノードと held は含めない */
  moves: LayoutMove[];
};

/**
 * ELK の配置結果から、ノードの移動先を決める。
 * 2 回目以降（align が true）は、確定済みのノードの重心に揃えて全体が飛ばないようにする。
 * 仮置きのノードを基準に混ぜると、ノードが増えるたびに既存のノードまでずれるので除く。
 */
export function planLayout(
  layout: ReadonlyMap<string, Point>,
  positions: ReadonlyMap<string, Point>,
  unplaced: ReadonlySet<string>,
  align: boolean,
  heldId: string | undefined,
): LayoutPlan {
  const placed = new Map(positions);
  for (const id of unplaced) {
    placed.delete(id);
  }
  const targets = align ? alignToPrevious(layout, placed) : layout;
  const moves: LayoutMove[] = [];
  for (const [id, to] of targets) {
    const point = positions.get(id);
    if (point !== undefined && id !== heldId) {
      moves.push({ point, to });
    }
  }
  return { targets, moves };
}

/** 通信から初めて見えたノードの仮置き位置。呼び出し元なら相手の左、呼ばれ側なら右に置く */
export function startNextTo(
  positions: ReadonlyMap<string, Point>,
  route: TopologyEdge,
  id: string,
): Point {
  const isSource = id === route.source;
  const neighbor = positions.get(isSource ? route.target : route.source);
  if (neighbor === undefined) {
    return { x: 0, y: 0 };
  }
  return { x: neighbor.x + (isSource ? -NEW_NODE_OFFSET : NEW_NODE_OFFSET), y: neighbor.y };
}

export function reportLayoutError(error: Error): void {
  console.error("Failed to lay out the topology", error);
}
