import type { Point, TopologyEdge } from "../model/topology.ts";
import type { LayoutDirection } from "./layout-direction.ts";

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

/** 通信から初めて見えたノードの仮置き位置。呼び出し元なら相手の手前、呼ばれ側なら先に置く */
export function startNextTo(
  positions: ReadonlyMap<string, Point>,
  route: TopologyEdge,
  id: string,
  direction: LayoutDirection,
): Point {
  const isSource = id === route.source;
  const neighbor = positions.get(isSource ? route.target : route.source);
  if (neighbor === undefined) {
    return { x: 0, y: 0 };
  }
  const offset = isSource ? -NEW_NODE_OFFSET : NEW_NODE_OFFSET;
  return direction === "RIGHT"
    ? { x: neighbor.x + offset, y: neighbor.y }
    : { x: neighbor.x, y: neighbor.y + offset };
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
