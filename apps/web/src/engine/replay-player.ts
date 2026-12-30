import type { Container } from "pixi.js";
import { type Replay, stepsStartedBetween } from "../model/replay.ts";
import type { LayoutScheduler } from "./layout-scheduler.ts";
import { ParticleSystem } from "./particle-system.ts";
import type { Scene } from "./scene.ts";

/** 選んだトレースの通信だけを、再生の時計に合わせて流す */
export class ReplayPlayer {
  private readonly scene: Scene;
  private readonly layout: LayoutScheduler;
  private readonly particles: ParticleSystem;
  private replay: Replay | undefined;
  private elapsedMs = -1;
  private needsNodes = false;

  constructor(scene: Scene, layout: LayoutScheduler, layer: Container) {
    this.scene = scene;
    this.layout = layout;
    this.particles = new ParticleSystem(layer);
  }

  play(replay: Replay | undefined): void {
    this.replay = replay;
    this.elapsedMs = -1;
    this.clear();
  }

  clear(): void {
    this.particles.clear();
    this.needsNodes = true;
  }

  /** 毎フレーム呼ぶ。横棒の表示とずれないよう、フレームの間隔ではなく始めた時刻から数える */
  update(): void {
    if (this.replay === undefined) {
      return;
    }
    if (this.needsNodes) {
      this.includeNodes(this.replay);
    }
    const now = performance.now() - this.replay.startedAt;
    this.particles.update(now - Math.max(this.elapsedMs, 0));
    for (const step of stepsStartedBetween(this.replay, this.elapsedMs, now)) {
      this.particles.launchCall(this.scene, step.event, step.flightMs, {
        elapsedMs: now - step.startMs,
      });
    }
    this.elapsedMs = now;
  }

  /** サーバーが再起動するとグラフは空に戻るが、開いているトレースは残る。通ったサービスを足してから流す */
  private includeNodes(replay: Replay): void {
    this.needsNodes = false;
    for (const { event } of replay.steps) {
      this.layout.include(event);
    }
  }

  destroy(): void {
    this.particles.destroy();
  }
}
