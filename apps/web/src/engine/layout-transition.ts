import type { Point } from "../model/topology.ts";
import { easeInOutCubic } from "./animation.ts";

const DEFAULT_DURATION_MS = 500;

type Motion = { point: Point; from: Point; to: Point };

/**
 * 再レイアウト時にノードを新しい位置へ滑らかに動かす。
 * Point は粒子やノードと共有しているので、新しいオブジェクトを作らずにその場で書き換える。
 */
export class LayoutTransition {
  private motions: Motion[] = [];
  private elapsedMs = 0;
  private readonly durationMs: number;

  constructor(durationMs = DEFAULT_DURATION_MS) {
    this.durationMs = durationMs;
  }

  get active(): boolean {
    return this.motions.length > 0;
  }

  start(targets: Iterable<{ point: Point; to: Point }>): void {
    this.motions = [];
    for (const { point, to } of targets) {
      this.motions.push({ point, from: { ...point }, to });
    }
    this.elapsedMs = 0;
  }

  /** アニメーションせずに、その場で移動先へ動かす（最初の配置など） */
  jump(targets: Iterable<{ point: Point; to: Point }>): void {
    this.motions = [];
    for (const { point, to } of targets) {
      point.x = to.x;
      point.y = to.y;
    }
  }

  /** ドラッグ中のノードなど、アニメーションの対象から外したい点を除く。 */
  cancel(point: Point): void {
    this.motions = this.motions.filter(function isOther(motion) {
      return motion.point !== point;
    });
  }

  /** 動いている点を移動先に置き換えた座標。途中の座標に画面を合わせないために使う */
  settled(positions: ReadonlyMap<string, Point>): ReadonlyMap<string, Point> {
    const destinations = new Map<Point, Point>();
    for (const { point, to } of this.motions) {
      destinations.set(point, to);
    }
    const settled = new Map<string, Point>();
    for (const [id, point] of positions) {
      settled.set(id, destinations.get(point) ?? point);
    }
    return settled;
  }

  /** @returns まだ動いている点があれば true */
  step(deltaMs: number): boolean {
    if (this.motions.length === 0) {
      return false;
    }
    this.elapsedMs += deltaMs;
    const progress = Math.min(1, this.elapsedMs / this.durationMs);
    const eased = easeInOutCubic(progress);
    for (const { point, from, to } of this.motions) {
      point.x = from.x + (to.x - from.x) * eased;
      point.y = from.y + (to.y - from.y) * eased;
    }
    if (progress >= 1) {
      this.motions = [];
    }
    return true;
  }
}
