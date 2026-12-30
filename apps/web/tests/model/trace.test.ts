import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import {
  addToTrace,
  createTrace,
  MAX_OMITTED_CALLS,
  MAX_TRACE_EVENTS,
  mergeTrace,
  type Trace,
} from "../../src/model/trace.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";

function call(id: string, startedAt: number, durationMs: number): CommunicationEvent {
  return {
    id,
    traceId: "t",
    spanId: id,
    source: "a",
    target: "b",
    protocol: "http",
    operation: id,
    startedAt,
    durationMs,
    status: id === "failed" ? "error" : "ok",
  };
}

function fullTrace(extra: number): Trace {
  const trace = createTrace("t");
  for (let i = 0; i < MAX_TRACE_EVENTS + extra; i++) {
    addToTrace(trace, call(String(i), i, 1));
  }
  return trace;
}

describe("buildTimeline", () => {
  it("orders calls by start, callers first, and spans all of them", () => {
    const trace = createTrace("t");
    for (const event of [
      call("async", 90, 60),
      call("child", 10, 5),
      call("root", 10, 100),
      call("failed", 20, 5),
    ]) {
      addToTrace(trace, event);
    }
    const timeline = buildTimeline(trace);
    expect(timeline.events.map((event) => event.id)).toEqual(["root", "child", "failed", "async"]);
    expect(timeline).toMatchObject({ startedAt: 10, durationMs: 140, errorCount: 1 });
  });
});

describe("addToTrace", () => {
  it("counts calls over the limit without keeping them", () => {
    const trace = createTrace("t");
    for (let i = 0; i < MAX_TRACE_EVENTS + 3; i++) {
      addToTrace(trace, call(String(i), i, 1));
    }
    expect(trace.events).toHaveLength(MAX_TRACE_EVENTS);
    addToTrace(trace, call("failed", 0, 1));
    expect(buildTimeline(trace)).toMatchObject({
      omittedCount: 4,
      callCount: MAX_TRACE_EVENTS + 4,
      errorCount: 1,
    });
  });

  it("ignores a call that is sent again", () => {
    const trace = createTrace("t");
    addToTrace(trace, call("failed", 0, 1));
    addToTrace(trace, call("failed", 0, 1));
    expect(buildTimeline(trace)).toMatchObject({ callCount: 1, errorCount: 1 });
  });

  it("does not count an omitted call twice", () => {
    const trace = fullTrace(3);
    addToTrace(trace, call(String(MAX_TRACE_EVENTS + 1), 0, 1));
    expect(trace.omitted.size).toBe(3);
  });

  it("keeps a failure over a success when full", () => {
    const trace = fullTrace(0);
    addToTrace(trace, call("failed", 0, 1));
    expect(trace.events).toHaveLength(MAX_TRACE_EVENTS);
    expect(trace.events.some((event) => event.id === "failed")).toBe(true);
    expect(buildTimeline(trace)).toMatchObject({ omittedCount: 1, errorCount: 1 });
  });
});

describe("a trace too long to count", () => {
  it("does not grow when the same calls are added again", () => {
    const calls = Array.from({ length: MAX_TRACE_EVENTS + MAX_OMITTED_CALLS + 5 }, (_, i) => ({
      ...call(String(i), i, 1),
      status: i % 2 === 0 ? ("error" as const) : ("ok" as const),
    }));
    const trace = createTrace("t");
    for (const event of calls) {
      addToTrace(trace, event);
    }
    const { callCount, errorCount, isCountCapped } = buildTimeline(trace);
    expect({ callCount, isCountCapped }).toEqual({
      callCount: MAX_TRACE_EVENTS + MAX_OMITTED_CALLS,
      isCountCapped: true,
    });
    for (const event of calls) {
      addToTrace(trace, event);
    }
    expect(buildTimeline(trace)).toMatchObject({ callCount, errorCount });
  });
});

describe("mergeTrace", () => {
  it("counts the calls both have once, omitted ones too", () => {
    const trace = fullTrace(2);
    const other = fullTrace(5);
    mergeTrace(trace, other);
    expect(buildTimeline(trace).callCount).toBe(MAX_TRACE_EVENTS + 5);
  });
});
