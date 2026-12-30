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

  it("reports every event as traffic", () => {
    const source = createDemoSource();
    const events = vi.fn();
    const traffic = vi.fn();
    source.subscribeEvents(events);
    source.subscribeTraffic(traffic);
    vi.advanceTimersByTime(1000);
    expect(traffic.mock.calls.length).toBeGreaterThan(0);
    expect(traffic).toHaveBeenCalledTimes(events.mock.calls.length);
    expect(traffic).toHaveBeenCalledWith(expect.objectContaining({ calls: 1, heldBack: 0 }));
  });

  it("applies the trouble, but not at a steady rate", () => {
    const trouble = vi.fn(() => undefined);
    const stopSteady = createDemoSource({ eventsPerSecond: 20, trouble }).subscribeEvents(vi.fn());
    vi.advanceTimersByTime(1000);
    stopSteady();
    expect(trouble).not.toHaveBeenCalled();
    createDemoSource({ trouble }).subscribeEvents(vi.fn());
    vi.advanceTimersByTime(1000);
    expect(trouble).toHaveBeenCalled();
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
