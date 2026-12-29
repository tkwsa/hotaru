import type { Point } from "../model/topology.ts";
import type { Scene } from "./scene.ts";

const DRAG_THRESHOLD_PX = 4;

/** ポインターを押してから離すまでの操作。押した位置から 4px 動くまではクリック扱い */
export class DragGesture {
  readonly pointerId: number;
  readonly start: Point;
  moved = false;
  private last: Point;

  constructor(pointerId: number, start: Point) {
    this.pointerId = pointerId;
    this.start = start;
    this.last = start;
  }

  /** @returns 前回からの移動量。まだクリックの範囲なら undefined */
  moveTo(screen: Point): Point | undefined {
    if (!this.moved) {
      if (Math.hypot(screen.x - this.start.x, screen.y - this.start.y) < DRAG_THRESHOLD_PX) {
        return undefined;
      }
      this.moved = true;
    }
    const delta = { x: screen.x - this.last.x, y: screen.y - this.last.y };
    this.last = screen;
    return delta;
  }
}

/**
 * ドラッグで掴んだノード。offset は掴んだ位置とノード中心の差（ワールド座標）。
 * 座標は ID で毎回引き直す。ドラッグ中にトポロジーが差し替わると、位置のオブジェクトも作り直されるため
 */
export type NodeGrab = { nodeId: string; offset: Point };

/** world の位置で押されたのがノードなら、そのノードを掴む */
export function grabNodeAt(scene: Scene, world: Point, target: unknown): NodeGrab | undefined {
  const nodeId = scene.nodeIdAt(target);
  const point = nodeId === undefined ? undefined : scene.positions.get(nodeId);
  if (nodeId === undefined || point === undefined) {
    return undefined;
  }
  return { nodeId, offset: { x: world.x - point.x, y: world.y - point.y } };
}

/** 掴んだノードを、掴んだ位置が world に来るように動かす */
export function dragNodeTo(scene: Scene, { nodeId, offset }: NodeGrab, world: Point): void {
  const point = scene.positions.get(nodeId);
  if (point !== undefined) {
    point.x = world.x - offset.x;
    point.y = world.y - offset.y;
    scene.syncNodes();
  }
}
