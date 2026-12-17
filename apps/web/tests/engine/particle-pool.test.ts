import { describe, expect, it, vi } from "vitest";
import { ParticlePool } from "../../src/engine/particle-pool.ts";

describe("ParticlePool", () => {
  it("creates a new item when no free item is available", () => {
    const create = vi.fn(() => ({ active: true }));
    const pool = new ParticlePool(create, () => {});
    pool.acquire();
    pool.acquire();
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("reuses released items after resetting them", () => {
    const pool = new ParticlePool(
      () => ({ active: true }),
      (item) => {
        item.active = false;
      },
    );
    const first = pool.acquire();
    pool.release(first);
    expect(pool.availableCount).toBe(1);
    expect(first.active).toBe(false);

    expect(pool.acquire()).toBe(first);
    expect(pool.availableCount).toBe(0);
  });
});
