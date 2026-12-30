import { afterEach, describe, expect, it, vi } from "vitest";
import { backfillTrace } from "../../src/model/backfill-trace.ts";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { addToTrace, createTrace, type Trace } from "../../src/model/trace.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";

function calls(count: number): CommunicationEvent[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `c${i}`,
    traceId: "t",
    spanId: `c${i}`,
    source: "a",
    target: "b",
    protocol: "http",
    operation: "GET",
    startedAt: i,
    durationMs: 1,
    status: "ok",
  }));
}

function traceOf(events: readonly CommunicationEvent[]): Trace {
  const trace = createTrace("t");
  for (const event of events) {
    addToTrace(trace, event);
  }
  return trace;
}

const { signal } = new AbortController();

afterEach(() => {
  vi.restoreAllMocks();
});

describe("backfillTrace", () => {
  it("adds the calls that did not reach the browser, once each", async () => {
    const recorded = calls(10);
    const trace = traceOf(recorded.slice(3, 5));
    expect(await backfillTrace(async () => recorded, trace, signal)).toBe("merged");
    expect(buildTimeline(trace).events).toEqual(recorded);
  });

  it("tells when the history has lost calls that are shown", async () => {
    const [first, ...rest] = calls(3);
    const trace = traceOf(first === undefined ? [] : [first]);
    expect(await backfillTrace(async () => rest, trace, signal)).toBe("partial");
    expect(trace.events).toHaveLength(3);
  });

  it("does not take a call that arrives meanwhile for a lost one", async () => {
    const trace = traceOf(calls(1));
    async function findSlowly() {
      addToTrace(trace, { ...(calls(2)[1] as CommunicationEvent) });
      return calls(1);
    }
    expect(await backfillTrace(findSlowly, trace, signal)).toBe("merged");
  });

  it("keeps what is shown when the history cannot be read", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const trace = traceOf(calls(2));
    expect(await backfillTrace(() => Promise.reject(new Error("503")), trace, signal)).toBe(
      "failed",
    );
    expect(trace.events).toHaveLength(2);
  });

  it("adds nothing once another trace was opened", async () => {
    const controller = new AbortController();
    const trace = traceOf(calls(2));
    async function findSlowly() {
      controller.abort();
      return calls(10);
    }
    expect(await backfillTrace(findSlowly, trace, controller.signal)).toBeUndefined();
    expect(trace.events).toHaveLength(2);
  });
});
