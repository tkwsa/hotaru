import { Sprite, type Texture } from "pixi.js";
import type { Point } from "../model/topology.ts";
import { easeInOutCubic } from "./animation.ts";
import { type EdgeRoute, pointAlong, STRAIGHT } from "./edge-path.ts";

const FADE_OUT_START = 0.85;
const PARTICLE_SCALE = 0.45;

/** 通信 1 件を表す光の玉。source から target へ接続線に沿って移動し、到着直前にフェードアウトする。 */
export class Particle {
  readonly sprite: Sprite;
  private from: Point = { x: 0, y: 0 };
  private to: Point = { x: 0, y: 0 };
  private route: EdgeRoute = STRAIGHT;
  private readonly position: Point = { x: 0, y: 0 };
  private elapsedMs = 0;
  private durationMs = 1;

  constructor(texture: Texture) {
    this.sprite = new Sprite(texture);
    this.sprite.anchor.set(0.5);
    this.sprite.blendMode = "add";
    this.sprite.scale.set(PARTICLE_SCALE);
    this.sprite.visible = false;
  }

  launch(from: Point, to: Point, route: EdgeRoute, durationMs: number, color: string): void {
    this.from = from;
    this.to = to;
    this.route = route;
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
    // 毎フレーム全粒子で呼ばれるため、座標オブジェクトを作らずに使い回す
    pointAlong(this.from, this.to, this.route, eased, this.position);
    this.sprite.position.set(this.position.x, this.position.y);
    this.sprite.alpha = progress < FADE_OUT_START ? 1 : (1 - progress) / (1 - FADE_OUT_START);
    return progress < 1;
  }

  reset(): void {
    this.sprite.visible = false;
  }
}
