import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { addToTrace, buildTimeline, MAX_TRACE_EVENTS, type Trace } from "../../src/model/trace.ts";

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

describe("buildTimeline", () => {
  it("orders calls by start, callers first, and spans all of them", () => {
    const trace: Trace = {
      id: "t",
      events: [
        call("async", 90, 60),
        call("child", 10, 5),
        call("root", 10, 100),
        call("failed", 20, 5),
      ],
      omittedCount: 0,
    };
    const timeline = buildTimeline(trace);
    expect(timeline.events.map((event) => event.id)).toEqual(["root", "child", "failed", "async"]);
    expect(timeline).toMatchObject({ startedAt: 10, durationMs: 140, errorCount: 1 });
  });
});

describe("addToTrace", () => {
  it("counts calls over the limit without keeping them", () => {
    const trace: Trace = { id: "t", events: [], omittedCount: 0 };
    for (let i = 0; i < MAX_TRACE_EVENTS + 3; i++) {
      addToTrace(trace, call(String(i), i, 1));
    }
    expect(trace.events).toHaveLength(MAX_TRACE_EVENTS);
    expect(buildTimeline(trace).omittedCount).toBe(3);
  });
});
