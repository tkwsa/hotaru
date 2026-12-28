import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { addToTrace, buildTimeline, createTrace, MAX_TRACE_EVENTS } from "../../src/model/trace.ts";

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
});
