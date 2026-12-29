import type { Container } from "pixi.js";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { routeOf } from "./edge.ts";
import { createGlowTexture } from "./glow-texture.ts";
import { Particle } from "./particle.ts";
import { ParticlePool } from "./particle-pool.ts";
import type { Scene } from "./scene.ts";
import { STATUS_COLORS } from "./status-colors.ts";

const MAX_ACTIVE_PARTICLES = 2000;

/** 飛行中の光の玉を管理する。使い終わった玉はプールに戻して再利用する */
export class ParticleSystem {
  private readonly pool: ParticlePool<Particle>;
  private readonly active = new Set<Particle>();
  private readonly texture = createGlowTexture();

  constructor(layer: Container) {
    const texture = this.texture;
    this.pool = new ParticlePool(
      function createParticle() {
        const particle = new Particle(texture);
        layer.addChild(particle.sprite);
        return particle;
      },
      function resetParticle(particle) {
        particle.reset();
      },
    );
  }

  get size(): number {
    return this.active.size;
  }

  /** 通信 1 件を流す。両端のノードがまだ無いとき、両端が同じとき、上限に達しているときは出さない */
  launchCall(scene: Scene, event: CommunicationEvent, durationMs: number, elapsedMs = 0): void {
    if (event.source === event.target) {
      return;
    }
    const from = scene.positions.get(event.source);
    const to = scene.positions.get(event.target);
    if (from === undefined || to === undefined || this.active.size >= MAX_ACTIVE_PARTICLES) {
      return;
    }
    const particle = this.pool.acquire();
    const route = routeOf(scene.routes, event.source, event.target);
    particle.launch(from, to, route, durationMs, STATUS_COLORS[event.status]);
    particle.update(elapsedMs);
    this.active.add(particle);
  }

  update(deltaMs: number): void {
    for (const particle of this.active) {
      if (particle.update(deltaMs)) {
        continue;
      }
      this.active.delete(particle);
      this.pool.release(particle);
    }
  }

  clear(): void {
    for (const particle of this.active) {
      this.pool.release(particle);
    }
    this.active.clear();
  }

  /** 光の玉のスプライトは layer ごと PixiJS が破棄する。共有のテクスチャだけここで破棄する */
  destroy(): void {
    this.texture.destroy(true);
  }
}
