import { beforeEach, describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { FailureWindow } from "../../src/model/failure-window.ts";
import { IncidentDetector } from "../../src/model/incident.ts";
import { edgeKey } from "../../src/model/topology.ts";
import { DEMO_ROUTES } from "../../src/transport/demo-topology.ts";
import { createDummyTrace } from "../../src/transport/dummy-trace.ts";

const START = 1_000_000;
const SETTLE_SECONDS = 5;
let now = START;
let sequence = 0;
let calls: FailureWindow;
let detector: IncidentDetector;
let isConnected = true;

function startDetector(settleSeconds: number): void {
  const window = new FailureWindow(settleSeconds);
  calls = window;
  detector = new IncidentDetector(() => (isConnected ? window.read(now) : undefined));
}

beforeEach(() => {
  now = START;
  sequence = 0;
  startDetector(SETTLE_SECONDS);
});

function call(change: Partial<CommunicationEvent>): CommunicationEvent {
  sequence += 1;
  return {
    id: `e${sequence}`,
    traceId: `t${sequence}`,
    spanId: `s${sequence}`,
    calleeSpanId: `c${sequence}`,
    source: "web",
    target: "api",
    protocol: "http",
    operation: "GET /",
    startedAt: now,
    durationMs: 1,
    status: "error",
    ...change,
  };
}

/** web → api → db。db の失敗が web まで伝わる。呼び出し元の通信が先に届く */
function requestFailingAtDb(): CommunicationEvent[] {
  const entry = call({});
  const query = call({
    traceId: entry.traceId,
    parentSpanId: entry.calleeSpanId,
    calleeSpanId: undefined,
    source: "api",
    target: "db",
  });
  return [entry, query];
}

function record(events: readonly CommunicationEvent[]): void {
  for (const event of events) calls.add(event, now);
}

function repeat(count: number, make: () => CommunicationEvent[]): void {
  for (let i = 0; i < count; i++) record(make());
}

describe("IncidentDetector", () => {
  it("names the innermost failing service and those it reached", () => {
    repeat(6, requestFailingAtDb);
    now += 6000;
    expect(detector.check()).toEqual({
      cause: "db",
      failureCount: 6,
      estimated: false,
      callCount: 6,
      since: START,
      traceId: "t11",
      affected: ["api", "web"],
      edges: new Set([edgeKey("web", "api"), edgeKey("api", "db")]),
      services: new Set(["web", "api", "db"]),
    });
  });

  it("does not blame the caller while the callee's failure may still arrive", () => {
    const late: CommunicationEvent[] = [];
    repeat(6, () => {
      const [entry, query] = requestFailingAtDb();
      if (query !== undefined) late.push(query);
      return entry === undefined ? [] : [entry];
    });
    now += 4000;
    expect(detector.check()).toBeUndefined();
    record(late);
    now += 2000;
    expect(detector.check()).toBeUndefined();
    now += 4000;
    expect(detector.check()?.cause).toBe("db");
  });

  it("still blames the callee when its failures keep arriving late", () => {
    startDetector(15);
    const waiting: { at: number; event: CommunicationEvent }[] = [];
    for (let second = 0; second < 90; second++) {
      const [entry, query] = requestFailingAtDb();
      if (entry !== undefined) calls.add(entry, now);
      if (query !== undefined) waiting.push({ at: now + 11_000, event: query });
      for (const { at, event } of waiting) if (at === now) calls.add(event, now);
      expect([undefined, "db"]).toContain(detector.check()?.cause);
      now += 1000;
    }
    expect(detector.check()?.cause).toBe("db");
  });

  it("counts the entry service as affected even if its own caller was not drawn", () => {
    repeat(6, () => [call({ parentSpanId: "undrawn" })]);
    now += 6000;
    expect(detector.check()?.affected).toEqual(["web"]);
  });

  it("lists the services nearest to the cause first", () => {
    repeat(6, () => [...requestFailingAtDb(), call({ source: "batch", target: "db" })]);
    now += 6000;
    expect(detector.check()?.affected).toEqual(["api", "batch", "web"]);
  });

  it("ignores a few failures, or a low rate", () => {
    repeat(4, () => [call({})]);
    now += 6000;
    expect(detector.check()).toBeUndefined();
    now += 60_000;
    repeat(9, () => [call({})]);
    repeat(90, () => [call({ status: "ok" })]);
    now += 6000;
    expect(detector.check()).toBeUndefined();
  });

  it("does not count a caller that is not told about the failure", () => {
    repeat(6, () => {
      const entry = call({ status: "ok" });
      const { traceId, calleeSpanId: parentSpanId } = entry;
      return [entry, call({ traceId, parentSpanId, source: "api", target: "worker" })];
    });
    now += 6000;
    expect(detector.check()).toMatchObject({ cause: "worker", affected: [] });
  });

  it("ends by itself once the failures stop", () => {
    repeat(6, requestFailingAtDb);
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
    now += 28_000;
    expect(detector.check()?.cause).toBe("db");
    now += 2000;
    expect(detector.check()).toBeUndefined();
  });

  it("keeps the cause while it lasts, and moves on when dismissed", () => {
    repeat(6, requestFailingAtDb);
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
    repeat(20, () => [call({ target: "auth" })]);
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
    detector.dismiss();
    expect(detector.check()?.cause).toBe("auth");
    detector.dismiss();
    expect(detector.check()).toBeUndefined();
    now += 60_000;
    expect(detector.check()).toBeUndefined();
    repeat(6, requestFailingAtDb);
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
  });

  it("remembers what was shown and dismissed while the failures are unknown", () => {
    repeat(6, requestFailingAtDb);
    now += 6000;
    const shown = detector.check();
    expect(shown?.cause).toBe("db");
    isConnected = false;
    expect(detector.check()).toBeUndefined();
    isConnected = true;
    expect(detector.check()).toEqual(shown);
    detector.dismiss();
    isConnected = false;
    expect(detector.check()).toBeUndefined();
    isConnected = true;
    expect(detector.check()).toBeUndefined();
  });

  it("survives calls that name each other as the caller", () => {
    repeat(6, () => {
      const [x, y] = [`x${sequence}`, `y${sequence}`];
      return [
        call({ traceId: x, spanId: x, parentSpanId: y }),
        call({ traceId: x, spanId: y, parentSpanId: x }),
        call({ traceId: x, parentSpanId: x, target: "db" }),
      ];
    });
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
  });

  it("finds the broken service in the demo traffic", () => {
    for (let i = 1; i <= 60; i++) {
      const config = { routes: DEMO_ROUTES, errorRate: 0, random: Math.random, now: () => now };
      const trouble = () => ({ service: "payment-service", kind: "failing" }) as const;
      record(createDummyTrace(i, { ...config, trouble }));
    }
    now += 6000;
    const incident = detector.check();
    expect(incident).toMatchObject({ cause: "payment-service" });
    expect(incident?.affected).toEqual(["order-service", "api-gateway", "web"]);
  });

  it("starts over after the failures are cleared, even for a dismissed cause", () => {
    const fail = () =>
      record(Array.from({ length: 6 }, () => call({ target: "db", status: "error" })));
    fail();
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
    detector.dismiss();
    calls.clear();
    expect(detector.check()).toBeUndefined();
    fail();
    now += 6000;
    expect(detector.check()?.cause).toBe("db");
  });
});
