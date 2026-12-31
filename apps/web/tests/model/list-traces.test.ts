import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { createEventHistory } from "../../src/model/event-history.ts";
import { listTraces } from "../../src/model/list-traces.ts";
import type { TraceFilter } from "../../src/model/trace-summary.ts";

const NOW = 100_000;

function call(
  traceId: string,
  route: string,
  startedAt: number,
  rest: Partial<CommunicationEvent> = {},
): CommunicationEvent {
  const [source = "", target = ""] = route.split(">");
  const id = `${traceId}-${route}-${startedAt}`;
  const base = { id, traceId, spanId: id, source, target, protocol: "http", operation: route };
  return { ...base, startedAt, durationMs: 10, status: "ok", ...rest };
}

function idsFor(events: CommunicationEvent[], filter: Partial<TraceFilter>): string[] {
  const all: TraceFilter = {
    selection: { kind: "node", id: "order" },
    errorsOnly: false,
    periodMs: undefined,
  };
  return listTraces(events, { ...all, ...filter }, NOW).map(({ id }) => id);
}

describe("listTraces", () => {
  const events = [
    call("old", "web>order", 10_000),
    call("failed", "web>order", 90_000),
    call("failed", "order>db", 90_005, { status: "error" }),
    call("other", "web>user", 95_000),
    call("reverse", "order>web", 95_000, { targetPlace: { host: "node-1" } }),
    call("", "web>order", 99_000),
  ];

  it("finds the traces of a service, a route or a host, the latest first", () => {
    expect(idsFor(events, {})).toEqual(["reverse", "failed", "old"]);
    expect(idsFor(events, { selection: { kind: "edge", source: "web", target: "order" } })).toEqual(
      ["failed", "old"],
    );
    expect(idsFor(events, { selection: { kind: "host", id: "node-1" } })).toEqual(["reverse"]);
  });

  it("narrows them by failure and time", () => {
    expect(idsFor(events, { errorsOnly: true })).toEqual(["failed"]);
    expect(idsFor(events, { periodMs: 10_000 })).toEqual(["reverse", "failed"]);
  });

  it("counts every call of a trace, and its own errors apart", () => {
    const outer = call("a", "web>order", 1000, { status: "error", durationMs: 30 });
    const inner = call("a", "order>db", 1000, { status: "error" });
    const filter: TraceFilter = {
      selection: { kind: "node", id: "order" },
      errorsOnly: false,
      periodMs: undefined,
    };
    // 内側の通信が先に届いても、呼び出し元の操作名を出す
    expect(listTraces([inner, outer], filter, NOW)).toEqual([
      {
        id: "a",
        operation: "web>order",
        startedAt: 1000,
        durationMs: 30,
        callCount: 2,
        errorCount: 2,
        ownErrorCount: 1,
      },
    ]);
  });
});

describe("fetchTraces of the demo", () => {
  it("tells whether there are more, and since when it has a record", async () => {
    const history = createEventHistory(2, () => NOW);
    for (const id of ["a", "b", "c"]) {
      history.record(call(id, "web>order", 1000 * id.charCodeAt(0)));
    }
    const filter: TraceFilter = {
      selection: { kind: "node", id: "order" },
      errorsOnly: false,
      periodMs: undefined,
    };
    const first = await history.fetchTraces(filter, 1);
    expect(first).toMatchObject({ enabled: true, hasMore: true, recordedFrom: 98_000 });
    expect(first.traces.map(({ id }) => id)).toEqual(["c"]);
    expect((await history.fetchTraces(filter, 2)).hasMore).toBe(false);
  });
});
