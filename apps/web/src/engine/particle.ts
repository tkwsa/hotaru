import { Sprite, type Texture } from "pixi.js";
import type { Point } from "../model/topology.ts";
import { easeInOutCubic } from "./animation.ts";

const FADE_OUT_START = 0.85;
const PARTICLE_SCALE = 0.45;

/** 通信 1 件を表す光の玉。source から target へ移動し、到着直前にフェードアウトする。 */
export class Particle {
  readonly sprite: Sprite;
  private from: Point = { x: 0, y: 0 };
  private to: Point = { x: 0, y: 0 };
  private elapsedMs = 0;
  private durationMs = 1;

  constructor(texture: Texture) {
    this.sprite = new Sprite(texture);
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = "add";
    this.sprite.scale.set(PARTICLE_SCALE);
    this.sprite.visible = false;
  }

  launch(from: Point, to: Point, durationMs: number, color: string): void {
    this.from = from;
    this.to = to;
    this.elapsedMs = 0;
    this.durationMs = Math.max(1, durationMs);
    this.sprite.tint = color;
    this.sprite.alpha = 1;
    this.sprite.position.set(from.x, from.y);
    this.sprite.visible = true;
  }

  /** @returns まだ移動中なら true、到着したら false */
  update(deltaMs: number): boolean {
    this.elapsedMs += deltaMs;
    const progress = Math.min(1, this.elapsedMs / this.durationMs);
    const eased = easeInOutCubic(progress);
    // 毎フレーム全粒子で呼ばれるため、座標オブジェクトを作らずに直接書き込む
    this.sprite.position.set(
      this.from.x + (this.to.x - this.from.x) * eased,
      this.from.y + (this.to.y - this.from.y) * eased,
    );
    this.sprite.alpha = progress < FADE_OUT_START ? 1 : (1 - progress) / (1 - FADE_OUT_START);
    return progress < 1;
  }

  reset(): void {
    this.sprite.visible = false;
  }
}
