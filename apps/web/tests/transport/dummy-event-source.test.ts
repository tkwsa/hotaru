import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import type { DemoRoute } from "../../src/transport/demo-topology.ts";
import { createDummyEvent, startDummyEventSource } from "../../src/transport/dummy-event-source.ts";

const ROUTES: readonly DemoRoute[] = [
  { source: "a", target: "b", protocol: "http", operations: ["GET /x", "GET /y"] },
  { source: "b", target: "c", protocol: "grpc", operations: ["Call"] },
];

function sequenceRandom(values: readonly number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length] ?? 0;
}

describe("createDummyEvent", () => {
  it("builds an event from the picked route", () => {
    const event = createDummyEvent(7, {
      routes: ROUTES,
      errorRate: 0.1,
      // route=a->b, operation=GET /y, duration, status
      random: sequenceRandom([0.1, 0.9, 0.5, 0.5]),
      now: () => 1000,
    });
    expect(event).toEqual({
      id: "event-7",
      traceId: "trace-7",
      spanId: "span-7",
      source: "a",
      target: "b",
      protocol: "http",
      operation: "GET /y",
      startedAt: 1000,
      durationMs: 201,
      status: "ok",
    });
  });

  it("marks the event as error when the roll is below the error rate", () => {
    const event = createDummyEvent(1, {
      routes: ROUTES,
      errorRate: 0.1,
      random: sequenceRandom([0.9, 0, 0, 0.05]),
      now: () => 0,
    });
    expect(event.source).toBe("b");
    expect(event.status).toBe("error");
  });
});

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
    expect(events.map((event) => event.id)).toEqual(["event-1", "event-2", "event-3"]);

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
