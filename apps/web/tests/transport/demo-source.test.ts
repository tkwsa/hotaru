import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDemoSource } from "../../src/transport/demo-source.ts";

describe("createDemoSource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives the demo topology and status right away", () => {
    const source = createDemoSource();
    const topology = vi.fn();
    const status = vi.fn();
    source.subscribeTopology(topology);
    source.subscribeStatus(status);
    expect(topology).toHaveBeenCalledWith(
      expect.objectContaining({ nodes: expect.arrayContaining([{ id: "web", label: "web" }]) }),
    );
    expect(status).toHaveBeenCalledWith("demo");
  });

  it("streams dummy events until unsubscribed", () => {
    const source = createDemoSource();
    const events = vi.fn();
    const stop = source.subscribeEvents(events);
    vi.advanceTimersByTime(1000);
    expect(events).toHaveBeenCalled();
    stop();
    events.mockClear();
    vi.advanceTimersByTime(1000);
    expect(events).not.toHaveBeenCalled();
  });
});
