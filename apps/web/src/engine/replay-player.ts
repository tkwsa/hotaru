import type { Container } from "pixi.js";
import { type Replay, stepsStartedBetween } from "../model/replay.ts";
import { ParticleSystem } from "./particle-system.ts";
import type { Scene } from "./scene.ts";

/** 選んだトレースの通信だけを、再生の時計に合わせて流す */
export class ReplayPlayer {
  private readonly scene: Scene;
  private readonly particles: ParticleSystem;
  private replay: Replay | undefined;
  private elapsedMs = -1;

  constructor(scene: Scene, layer: Container) {
    this.scene = scene;
    this.particles = new ParticleSystem(layer);
  }

  play(replay: Replay | undefined): void {
    this.replay = replay;
    this.elapsedMs = -1;
    this.particles.clear();
  }

  clear(): void {
    this.particles.clear();
  }

  /** 毎フレーム呼ぶ。横棒の表示とずれないよう、フレームの間隔ではなく始めた時刻から数える */
  update(): void {
    if (this.replay === undefined) {
      return;
    }
    const now = performance.now() - this.replay.startedAt;
    this.particles.update(now - Math.max(this.elapsedMs, 0));
    for (const step of stepsStartedBetween(this.replay, this.elapsedMs, now)) {
      this.particles.launchCall(this.scene, step.event, step.flightMs, now - step.startMs);
    }
    this.elapsedMs = now;
  }

  destroy(): void {
    this.particles.destroy();
  }
}
