import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import type { DemoRoute } from "../../src/transport/demo-topology.ts";
import { startDummyEventSource } from "../../src/transport/dummy-event-source.ts";

const ROUTES: readonly DemoRoute[] = [
  { source: "a", target: "b", protocol: "http", operations: ["GET /x", "GET /y"] },
  { source: "b", target: "c", protocol: "grpc", operations: ["Call"] },
];

describe("startDummyEventSource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("emits events on every interval until stopped", () => {
    const events: CommunicationEvent[] = [];
    const stop = startDummyEventSource(
      { routes: ROUTES, intervalMs: 100, maxBurst: 1, random: () => 0.5, now: () => 0 },
      (event) => events.push(event),
    );

    vi.advanceTimersByTime(300);
    expect(events.map((event) => event.id)).toEqual(["event-1-1", "event-1-2", "event-2-1"]);

    stop();
    vi.advanceTimersByTime(300);
    expect(events).toHaveLength(3);
  });
});

describe("startDummyEventSource with a steady rate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("emits the requested number of events per second, carrying fractions over", () => {
    const events: CommunicationEvent[] = [];
    const stop = startDummyEventSource({ routes: ROUTES, eventsPerSecond: 30 }, (event) =>
      events.push(event),
    );
    vi.advanceTimersByTime(1000);
    expect(events).toHaveLength(30);
    vi.advanceTimersByTime(1000);
    expect(events).toHaveLength(60);
    stop();
  });
});
