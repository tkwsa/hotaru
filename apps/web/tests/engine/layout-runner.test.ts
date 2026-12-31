import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LayoutResult } from "../../src/engine/layout.ts";
import { LayoutRunner } from "../../src/engine/layout-runner.ts";

function result(): LayoutResult {
  return { positions: new Map(), routes: new Map() };
}

describe("LayoutRunner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("passes on only the latest result, even when an older one arrives later", async () => {
    const first = Promise.withResolvers<LayoutResult>();
    const second = Promise.withResolvers<LayoutResult>();
    const compute = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const apply = vi.fn();
    const runner = new LayoutRunner(compute, apply, () => {});
    runner.run();
    runner.run();
    const latest = result();
    second.resolve(latest);
    first.resolve(result());
    await vi.advanceTimersByTimeAsync(0);
    expect(apply.mock.calls).toEqual([[latest]]);
  });

  it("computes once for calls in quick succession, and never after dispose", async () => {
    const compute = vi.fn(async () => result());
    const apply = vi.fn();
    const runner = new LayoutRunner(compute, apply, () => {});
    runner.runSoon();
    runner.runSoon();
    await vi.advanceTimersByTimeAsync(1000);
    expect(compute).toHaveBeenCalledTimes(1);
    runner.run();
    runner.dispose();
    await vi.advanceTimersByTimeAsync(0);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it("does not put it off for as long as the calls go on", async () => {
    const compute = vi.fn(async () => result());
    const runner = new LayoutRunner(
      compute,
      () => {},
      () => {},
    );
    for (let ms = 0; ms < 3000; ms += 100) {
      runner.runSoon();
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(compute).toHaveBeenCalledTimes(3);
  });

  it("leaves more time between computations that take long", async () => {
    const compute = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return result();
    });
    const runner = new LayoutRunner(
      compute,
      () => {},
      () => {},
    );
    for (let ms = 0; ms < 6000; ms += 100) {
      runner.runSoon();
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("tells about a failure only if nothing newer is running", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onFailed = vi.fn();
    const compute = vi.fn().mockRejectedValue(new Error("no chunk"));
    const runner = new LayoutRunner(compute, vi.fn(), onFailed);
    runner.run();
    runner.run();
    await vi.advanceTimersByTimeAsync(0);
    expect(onFailed).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});
