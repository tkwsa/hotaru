import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { countOwnErrors } from "../../src/model/own-errors.ts";
import type { Selection } from "../../src/model/selection.ts";
import { addToTrace, createTrace, MAX_TRACE_EVENTS } from "../../src/model/trace.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";

function call(source: string, target: string, status: "ok" | "error", id = `${source}-${target}`) {
  const event: CommunicationEvent = {
    id,
    traceId: "t",
    spanId: id,
    source,
    target,
    targetPlace: { host: `host-of-${target}` },
    protocol: "http",
    operation: "GET /",
    startedAt: 0,
    durationMs: 1,
    status,
  };
  return event;
}

function timelineOf(events: CommunicationEvent[]) {
  const trace = createTrace("t");
  for (const event of events) addToTrace(trace, event);
  return buildTimeline(trace);
}

function node(id: string): Selection {
  return { kind: "node", id };
}

describe("countOwnErrors", () => {
  const timeline = timelineOf([
    call("web", "api", "error"),
    call("api", "db", "error"),
    call("api", "cache", "ok"),
  ]);

  it("counts only the failures of the selected service", () => {
    expect(timeline.errorCount).toBe(2);
    expect(countOwnErrors(node("db"), timeline)).toBe(1);
    expect(countOwnErrors(node("api"), timeline)).toBe(1);
    // 失敗した通信の呼び出し元と、正常なサービス
    expect(countOwnErrors(node("web"), timeline)).toBe(0);
    expect(countOwnErrors(node("cache"), timeline)).toBe(0);
  });

  it("counts the failures on a route or a host", () => {
    expect(countOwnErrors({ kind: "edge", source: "api", target: "db" }, timeline)).toBe(1);
    expect(countOwnErrors({ kind: "edge", source: "api", target: "cache" }, timeline)).toBe(0);
    expect(countOwnErrors({ kind: "host", id: "host-of-db" }, timeline)).toBe(1);
  });

  it("does not guess when a failure was left out of the trace", () => {
    const calls = Array.from({ length: MAX_TRACE_EVENTS + 1 }, (_, i) =>
      call("api", "db", "error", `e${i}`),
    );
    expect(countOwnErrors(node("db"), timelineOf(calls))).toBeUndefined();
    const capped = { ...timeline, isCountCapped: true };
    expect(countOwnErrors(node("db"), capped)).toBeUndefined();
  });
});
