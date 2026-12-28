import { Container } from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Replay } from "../model/replay.ts";
import { animationDurationMs } from "./animation.ts";
import { ParticleSystem } from "./particle-system.ts";
import { ReplayPlayer } from "./replay-player.ts";
import type { Scene } from "./scene.ts";

/**
 * 光の玉で見せる通信。届いた通信をそのまま流す普段の表示と、選んだトレースの再生を切り替える。
 * 再生中も普段の光の玉は隠したまま進め、終わったらすぐ今の流れに戻れるようにする。
 */
export class Traffic {
  private readonly scene: Scene;
  private readonly liveLayer = new Container();
  private readonly live: ParticleSystem;
  private readonly player: ReplayPlayer;

  constructor(scene: Scene) {
    const replayLayer = new Container();
    scene.particleLayer.addChild(this.liveLayer, replayLayer);
    this.scene = scene;
    this.live = new ParticleSystem(this.liveLayer);
    this.player = new ReplayPlayer(scene, replayLayer);
  }

  get size(): number {
    return this.live.size;
  }

  emit(event: CommunicationEvent): void {
    this.live.launchCall(this.scene, event, animationDurationMs(event.durationMs));
  }

  /** undefined なら再生をやめて普段の表示に戻す */
  play(replay: Replay | undefined): void {
    this.liveLayer.visible = replay === undefined;
    this.player.play(replay);
  }

  /** ノードの座標が作り直されるときに呼ぶ。再生の続きは新しい座標で流す */
  clear(): void {
    this.live.clear();
    this.player.clear();
  }

  update(deltaMs: number): void {
    this.live.update(deltaMs);
    this.player.update();
  }

  destroy(): void {
    this.live.destroy();
    this.player.destroy();
  }
}
