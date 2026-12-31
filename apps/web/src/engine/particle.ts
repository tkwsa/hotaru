import { Sprite, type Texture } from "pixi.js";
import type { Point } from "../model/topology.ts";
import { easeInOutCubic } from "./animation.ts";
import { type EdgePath, pointAlong } from "./edge-path.ts";

const FADE_OUT_START = 0.85;
const PARTICLE_SCALE = 0.45;

/** 通信 1 件を表す光の玉。source から target へ接続線に沿って移動し、到着直前にフェードアウトする。 */
export class Particle {
  readonly sprite: Sprite;
  private path: EdgePath | undefined;
  private readonly position: Point = { x: 0, y: 0 };
  private elapsedMs = 0;
  private durationMs = 1;
  private opacity = 1;

  constructor(texture: Texture, color: string) {
    this.sprite = new Sprite(texture);
    this.sprite.tint = color;
    this.sprite.anchor.set(0.5);
    this.sprite.scale.set(PARTICLE_SCALE);
    this.sprite.visible = false;
  }

  launch(path: EdgePath, durationMs: number, opacity: number): void {
    this.path = path;
    this.elapsedMs = 0;
    this.durationMs = Math.max(1, durationMs);
    this.opacity = opacity;
    this.sprite.alpha = opacity;
    this.sprite.visible = true;
  }

  /** @returns まだ移動中なら true、到着したら false */
  update(deltaMs: number): boolean {
    if (this.path === undefined) {
      return false;
    }
    this.elapsedMs += deltaMs;
    const progress = Math.min(1, this.elapsedMs / this.durationMs);
    const eased = easeInOutCubic(progress);
    // 毎フレーム全粒子で呼ばれるため、座標オブジェクトを作らずに使い回す
    pointAlong(this.path, eased, this.position);
    this.sprite.position.set(this.position.x, this.position.y);
    const fade = progress < FADE_OUT_START ? 1 : (1 - progress) / (1 - FADE_OUT_START);
    this.sprite.alpha = fade * this.opacity;
    return progress < 1;
  }

  reset(): void {
    this.path = undefined;
    this.sprite.visible = false;
  }
}
