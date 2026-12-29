import type { Point } from "../model/topology.ts";

/** PixiJS のポインターイベントのうち、ここで見るもの */
type PointerLike = {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  global: Point;
};

/** 2 本の指の動き 1 回分。中点が move だけ動いて center に来て、指の間隔が factor 倍になった */
export type PinchChange = { center: Point; move: Point; factor: number };

/** 触れている指を 2 本まで覚え、2 本そろっているあいだの動きを拡大・縮小と移動に直す */
export class PinchGesture {
  private readonly fingers = new Map<number, Point>();

  get active(): boolean {
    return this.fingers.size === 2;
  }

  /** 触れ始めの 1 本目か、マウスのボタンなら、離したことが伝わらずに残った指を、ここで忘れる */
  press({ pointerId, pointerType, isPrimary, global }: PointerLike): void {
    if (isPrimary) {
      this.fingers.clear();
    }
    if (pointerType === "touch" && !this.active) {
      this.fingers.set(pointerId, { x: global.x, y: global.y });
    }
  }

  release(pointerId: number): void {
    this.fingers.delete(pointerId);
  }

  /**
   * 1 本だけのあいだも位置は覚え直す。2 本目が触れたときに、古い位置から測らないため。
   * @returns 覚えている 2 本のどちらかが動いたのでなければ undefined
   */
  moveTo({
    pointerId,
    global,
  }: Pick<PointerLike, "pointerId" | "global">): PinchChange | undefined {
    if (!this.fingers.has(pointerId)) {
      return undefined;
    }
    const before = this.span();
    this.fingers.set(pointerId, { x: global.x, y: global.y });
    if (!this.active) {
      return undefined;
    }
    const after = this.span();
    return {
      center: after.center,
      move: { x: after.center.x - before.center.x, y: after.center.y - before.center.y },
      factor: after.distance / before.distance,
    };
  }

  private span(): { center: Point; distance: number } {
    const [a = { x: 0, y: 0 }, b = a] = this.fingers.values();
    return {
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      // 指が重なっても 0 で割らない
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
}
