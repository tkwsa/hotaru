import { Container, type Texture } from "pixi.js";
import type { CommunicationEvent, CommunicationStatus } from "../model/communication-event.ts";
import { pathOf } from "./edge-source.ts";
import { createGlowTexture } from "./glow-texture.ts";
import { Particle } from "./particle.ts";
import { ParticlePool } from "./particle-pool.ts";
import type { Scene } from "./scene.ts";
import { STATUS_COLORS } from "./status-colors.ts";

const MAX_ACTIVE_PARTICLES = 2000;

/** elapsedMs は出発してからすでに経った時間、opacity は濃さ */
type LaunchOptions = { elapsedMs?: number; opacity?: number };

type Flight = { particle: Particle; status: CommunicationStatus };

/** 飛行中の光の玉を管理する。使い終わった玉はプールに戻して再利用する */
export class ParticleSystem {
  private readonly pools: Record<CommunicationStatus, ParticlePool<Particle>>;
  private readonly active = new Set<Flight>();
  private readonly texture = createGlowTexture();

  constructor(layer: Container) {
    // 後から足したほうが手前に描かれる。混んでいても、失敗が正常な通信に隠れないようにする
    this.pools = {
      ok: createPool(layer, this.texture, STATUS_COLORS.ok),
      error: createPool(layer, this.texture, STATUS_COLORS.error),
    };
  }

  get size(): number {
    return this.active.size;
  }

  /** 通信 1 件を流す。両端のノードがまだ無いとき、両端が同じとき、上限に達しているときは出さない */
  launchCall(
    scene: Scene,
    event: CommunicationEvent,
    durationMs: number,
    { elapsedMs = 0, opacity = 1 }: LaunchOptions = {},
  ): void {
    if (event.source === event.target) {
      return;
    }
    const path = pathOf(scene, event);
    if (path === undefined || this.active.size >= MAX_ACTIVE_PARTICLES) {
      return;
    }
    const particle = this.pools[event.status].acquire();
    particle.launch(path, durationMs, opacity);
    particle.update(elapsedMs);
    this.active.add({ particle, status: event.status });
  }

  update(deltaMs: number): void {
    for (const flight of this.active) {
      if (flight.particle.update(deltaMs)) {
        continue;
      }
      this.active.delete(flight);
      this.pools[flight.status].release(flight.particle);
    }
  }

  clear(): void {
    for (const { particle, status } of this.active) {
      this.pools[status].release(particle);
    }
    this.active.clear();
  }

  /** 光の玉のスプライトは layer ごと PixiJS が破棄する。共有のテクスチャだけここで破棄する */
  destroy(): void {
    this.texture.destroy(true);
  }
}

function createPool(parent: Container, texture: Texture, color: string): ParticlePool<Particle> {
  const layer = new Container();
  parent.addChild(layer);
  return new ParticlePool(
    function createParticle() {
      const particle = new Particle(texture, color);
      layer.addChild(particle.sprite);
      return particle;
    },
    function resetParticle(particle) {
      particle.reset();
    },
  );
}
