import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import type { Selection } from "../../src/model/selection.ts";
import { TraceBuffer } from "../../src/model/trace-buffer.ts";

const NODE_A: Selection = { kind: "node", id: "a" };

function call(traceId: string, overrides: Partial<CommunicationEvent> = {}): CommunicationEvent {
  return {
    id: `${traceId}-1`,
    traceId,
    spanId: "s",
    source: "a",
    target: "b",
    protocol: "http",
    operation: "GET /",
    startedAt: 0,
    durationMs: 1,
    status: "ok",
    ...overrides,
  };
}

function ids(buffer: TraceBuffer, selection = NODE_A, errorsOnly = false, limit = 10): string[] {
  return buffer.find({ selection, errorsOnly, from: 0, limit }).map((trace) => trace.id);
}

describe("TraceBuffer", () => {
  it("groups calls by trace and lists the newest first", () => {
    const buffer = new TraceBuffer();
    for (const event of [call("t1"), call("t2"), call("t1", { id: "x" }), call("")]) {
      buffer.record(event);
    }
    expect(ids(buffer)).toEqual(["t2", "t1"]);
    expect(
      buffer.find({ selection: NODE_A, errorsOnly: false, from: 0, limit: 10 })[1]?.events,
    ).toHaveLength(2);
    expect(ids(buffer, NODE_A, false, 1)).toEqual(["t2"]);
  });

  it("finds traces through a service or a route", () => {
    const buffer = new TraceBuffer();
    buffer.record(call("t1"));
    buffer.record(call("t2", { source: "b", target: "c" }));
    expect(ids(buffer, { kind: "node", id: "b" })).toEqual(["t2", "t1"]);
    expect(ids(buffer, { kind: "edge", source: "a", target: "b" })).toEqual(["t1"]);
    expect(ids(buffer, { kind: "edge", source: "b", target: "a" })).toEqual([]);
  });

  it("can list only traces with an error anywhere", () => {
    const buffer = new TraceBuffer();
    buffer.record(call("t1"));
    buffer.record(call("t2"));
    buffer.record(call("t1", { id: "x", source: "b", target: "c", status: "error" }));
    expect(ids(buffer, NODE_A, true)).toEqual(["t1"]);
  });

  it("leaves out traces whose calls started too early", () => {
    const buffer = new TraceBuffer();
    buffer.record(call("early", { startedAt: 100 }));
    buffer.record(call("late", { startedAt: 200 }));
    const query = { selection: NODE_A, errorsOnly: false, limit: 10 };
    expect(buffer.find({ ...query, from: 0 })).toHaveLength(2);
    expect(buffer.find({ ...query, from: 200 }).map(({ id }) => id)).toEqual(["late"]);
  });

  it("drops the oldest trace over the limit, but not the pinned one", () => {
    const buffer = new TraceBuffer(2);
    buffer.record(call("t1"));
    const [first] = buffer.find({ selection: NODE_A, errorsOnly: false, from: 0, limit: 1 });
    buffer.pin(first);
    buffer.record(call("t2"));
    buffer.record(call("t3"));
    expect(ids(buffer)).toEqual(["t3", "t1"]);
    buffer.record(call("t1", { id: "x" }));
    expect(first?.events).toHaveLength(2);

    buffer.pin(undefined);
    buffer.record(call("t4"));
    expect(ids(buffer)).toEqual(["t4", "t3"]);
  });

  it("takes back a trace that was dropped before it was pinned", () => {
    const buffer = new TraceBuffer(1);
    buffer.record(call("t1"));
    const [first] = buffer.find({ selection: NODE_A, errorsOnly: false, from: 0, limit: 1 });
    buffer.record(call("t2"));
    buffer.pin(first);
    buffer.record(call("t1", { id: "x" }));
    expect(first?.events).toHaveLength(2);
    expect(ids(buffer)).toEqual(["t1"]);
  });

  it("keeps following a trace that was dropped and started again before it was pinned", () => {
    const buffer = new TraceBuffer(1);
    buffer.record(call("t1"));
    const [first] = buffer.find({ selection: NODE_A, errorsOnly: false, from: 0, limit: 1 });
    buffer.record(call("t2"));
    buffer.record(call("t1", { id: "late", status: "error" }));
    buffer.pin(first);
    buffer.record(call("t1", { id: "later" }));
    expect(first?.events.map((event) => event.id)).toEqual(["t1-1", "late", "later"]);
    expect(first?.errorCount).toBe(1);
  });

  it("finds a trace by a pasted ID", () => {
    const buffer = new TraceBuffer();
    buffer.record(call("0af7651916cd43dd"));
    expect(buffer.findById(" 0AF7651916CD43DD\n")?.id).toBe("0af7651916cd43dd");
    expect(buffer.findById("0af7")).toBeUndefined();
  });
});
