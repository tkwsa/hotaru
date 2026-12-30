import type { Point } from "../model/topology.ts";

const REPEAT_MS = 300;
const REPEAT_DISTANCE_PX = 8;

/**
 * ダブルクリックの 2 回目を見分ける。1 回目で詳細パネルが開くと図が動き、
 * 2 回目は別のものや何も無い所を押したことになるので、選択には使わない。
 */
export class ClickFilter {
  private last: (Point & { at: number }) | undefined;

  /** @param at ミリ秒の時刻 */
  isRepeat(point: Point, at: number): boolean {
    const { last } = this;
    this.last = { ...point, at };
    return (
      last !== undefined &&
      at - last.at < REPEAT_MS &&
      Math.hypot(point.x - last.x, point.y - last.y) < REPEAT_DISTANCE_PX
    );
  }
}
