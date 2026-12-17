import type { Container } from "pixi.js";
import type { Point } from "../model/topology.ts";
import type { EdgeRoute } from "./edge-path.ts";
import { createGlowTexture } from "./glow-texture.ts";
import { Particle } from "./particle.ts";
import { ParticlePool } from "./particle-pool.ts";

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

  /** 上限に達しているときは出さない */
  launch(from: Point, to: Point, route: EdgeRoute, durationMs: number, color: string): void {
    if (this.active.size >= MAX_ACTIVE_PARTICLES) {
      return;
    }
    const particle = this.pool.acquire();
    particle.launch(from, to, route, durationMs, color);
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
