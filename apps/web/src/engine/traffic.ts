import { Container } from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Highlight } from "../model/highlight.ts";
import type { Replay } from "../model/replay.ts";
import { isEdgeHighlighted, isEdgeInPart } from "../model/selection.ts";
import { animationDurationMs } from "./animation.ts";
import type { LayoutScheduler } from "./layout-scheduler.ts";
import { ParticleSystem } from "./particle-system.ts";
import { ReplayPlayer } from "./replay-player.ts";
import type { Scene } from "./scene.ts";

/** 絞り込みから外れた経路の、普段の光の玉の濃さ */
const DIMMED_LIVE_ALPHA = 0.12;

/**
 * 光の玉で見せる通信。届いた通信をそのまま流す普段の表示と、選んだトレースの再生を切り替える。
 * 再生中も普段の光の玉は隠したまま進め、終わったらすぐ今の流れに戻れるようにする。
 */
export class Traffic {
  private readonly scene: Scene;
  private readonly layout: LayoutScheduler;
  private readonly liveLayer = new Container();
  private readonly live: ParticleSystem;
  private readonly player: ReplayPlayer;
  private highlight: Highlight | undefined;
  private isReplaying = false;

  constructor(scene: Scene, layout: LayoutScheduler) {
    const replayLayer = new Container();
    scene.particleLayer.addChild(this.liveLayer, replayLayer);
    this.scene = scene;
    this.layout = layout;
    this.live = new ParticleSystem(this.liveLayer);
    this.player = new ReplayPlayer(scene, layout, replayLayer);
  }

  /** 普段の光の玉の数。再生の玉は含まない */
  get size(): number {
    return this.live.size;
  }

  emit(event: CommunicationEvent): void {
    this.layout.include(event);
    // 非表示タブでは ticker が止まり粒子が解放されないため、表示されない通信は描かない
    // 配置を待つあいだも描かない。描画が止まっていて、再開したときに一斉に流れ出してしまう
    if (!document.hidden && this.scene.world.visible) {
      const opacity = this.isFilteredOut(event) ? DIMMED_LIVE_ALPHA : 1;
      this.live.launchCall(this.scene, event, animationDurationMs(event.durationMs), { opacity });
    }
  }

  /** undefined なら再生をやめて普段の表示に戻す */
  play(replay: Replay | undefined): void {
    this.isReplaying = replay !== undefined;
    this.showLive();
    this.player.play(replay);
  }

  /** トレースを見ているあいだは、関係のない通信と紛れないよう普段の光の玉を隠す。受信と集計は続く */
  setSelection(selection: Highlight | undefined): void {
    this.highlight = selection;
    this.showLive();
  }

  private showLive(): void {
    this.liveLayer.visible = !this.isReplaying && this.highlight?.kind !== "trace";
  }

  private isFilteredOut(event: CommunicationEvent): boolean {
    const { highlight } = this;
    if (highlight?.kind !== "filtered" || (highlight.part.isFailing && event.status === "error")) {
      return false;
    }
    return !isEdgeInPart(highlight, event) && !isEdgeHighlighted(highlight, event);
  }

  /** 見ている時刻が飛んだとき、流れている途中の光の玉を消す。1 つのトレースの再生は続ける */
  clearShown(): void {
    this.live.clear();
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
