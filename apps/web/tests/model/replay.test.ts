import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import {
  createReplay,
  MAX_FLIGHT_MS,
  MIN_FLIGHT_MS,
  REPLAY_SPAN_MS,
  stepsStartedBetween,
} from "../../src/model/replay.ts";
import { addToTrace, createTrace } from "../../src/model/trace.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";

function replayOf(...calls: [id: string, startedAt: number, durationMs: number][]) {
  const trace = createTrace("t");
  for (const [id, startedAt, durationMs] of calls) {
    const event: CommunicationEvent = {
      id,
      traceId: "t",
      spanId: id,
      source: "a",
      target: "b",
      protocol: "http",
      operation: "GET /",
      startedAt,
      durationMs,
      status: "ok",
    };
    addToTrace(trace, event);
  }
  return createReplay(buildTimeline(trace), 0);
}

describe("createReplay", () => {
  it("stretches the trace to the replay span and keeps the gaps between calls in proportion", () => {
    const { steps, durationMs } = replayOf(["child", 1100, 20], ["root", 1000, 200]);
    expect(steps).toMatchObject([
      { event: { id: "root" }, startMs: 0, flightMs: MAX_FLIGHT_MS },
      { event: { id: "child" }, startMs: REPLAY_SPAN_MS / 2, flightMs: REPLAY_SPAN_MS / 10 },
    ]);
    expect(durationMs).toBe(REPLAY_SPAN_MS);
  });

  it("keeps short calls visible and waits for the last one to arrive", () => {
    const { steps, durationMs } = replayOf(["root", 0, 1000], ["last", 999, 1]);
    expect(steps[1]?.flightMs).toBe(MIN_FLIGHT_MS);
    expect(durationMs).toBeCloseTo(REPLAY_SPAN_MS * 0.999 + MIN_FLIGHT_MS);
  });

  it("plays a trace shorter than 1 ms on the same scale as its bars", () => {
    const { steps, durationMs } = replayOf(["only", 1000, 0.1]);
    expect(steps).toMatchObject([{ startMs: 0, flightMs: REPLAY_SPAN_MS / 10 }]);
    expect(durationMs).toBe(REPLAY_SPAN_MS);
  });
});

describe("stepsStartedBetween", () => {
  const replay = replayOf(["root", 0, 1000], ["early", 200, 10], ["late", 680, 200]);
  function idsBetween(previousMs: number, nowMs: number) {
    return stepsStartedBetween(replay, previousMs, nowMs).map((step) => step.event.id);
  }

  it("returns each call once, when it starts", () => {
    expect(idsBetween(-1, 0)).toEqual(["root"]);
    expect(idsBetween(0, 16)).toEqual([]);
    expect(idsBetween(990, 1000)).toEqual(["early"]);
    expect(idsBetween(1000, 1016)).toEqual([]);
  });

  it("skips calls that have already arrived after a long pause", () => {
    expect(idsBetween(16, 3500)).toEqual(["late"]);
  });
});
