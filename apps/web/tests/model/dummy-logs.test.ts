import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { createDummyLogs } from "../../src/model/dummy-logs.ts";
import { DEMO_ROUTES } from "../../src/transport/demo-topology.ts";
import { createDummyTrace } from "../../src/transport/dummy-trace.ts";

const NOW = 1_000_000;

function call(id: string, change: Partial<CommunicationEvent>): CommunicationEvent {
  return {
    id,
    traceId: "t1",
    spanId: `span-${id}`,
    calleeSpanId: `callee-${id}`,
    source: "web",
    target: "orders",
    protocol: "http",
    operation: "POST /orders",
    startedAt: 0,
    durationMs: 10,
    status: "ok",
    ...change,
  };
}

describe("createDummyLogs", () => {
  it("blames the callee that failed, and gives the cause where it began", () => {
    const events = [
      call("1", { status: "error" }),
      call("2", {
        parentSpanId: "callee-1",
        source: "orders",
        target: "postgres",
        protocol: "postgresql",
        operation: "INSERT orders",
        durationMs: 5,
        status: "error",
      }),
      call("3", { parentSpanId: "callee-1", source: "orders", target: "redis", protocol: "redis" }),
    ];
    const { logs } = createDummyLogs(events, { traceId: "t1" }, NOW);
    expect(logs.map(({ service, severity, body }) => [service, severity, body])).toEqual([
      ["orders", "error", "POST /orders failed: postgres returned an error"],
      ["orders", "error", expect.stringMatching(/^postgres: INSERT orders: ./)],
    ]);
    expect(createDummyLogs(events, { traceId: "t1" }, NOW).logs).toEqual(logs);
  });

  it("does not blame a consumer, whose failure the producer never sees", () => {
    const events = [
      call("1", { status: "error" }),
      call("2", { parentSpanId: "callee-1", target: "email", protocol: "kafka", status: "error" }),
    ];
    const [log] = createDummyLogs(events, { service: "orders" }, NOW).logs;
    expect(log?.body).not.toContain("email");
  });

  it("returns the latest logs that have been written by now", () => {
    const events = Array.from({ length: 30 }, (_, i) => call(String(i), { startedAt: NOW - i }));
    const { logs, truncated } = createDummyLogs(events, { service: "orders" }, NOW);
    expect(logs).toHaveLength(20);
    expect(logs[0]?.time).toBe(NOW);
    expect(truncated).toBe(false);
    const more = [...events, call("30", {})];
    expect(createDummyLogs(more, { service: "orders" }, NOW)).toMatchObject({
      logs: { length: 20 },
      truncated: true,
    });
    expect(createDummyLogs(events, { service: "none" }, NOW).logs).toEqual([]);
  });

  it("explains every failure in the demo traffic", () => {
    for (let sequence = 1; sequence <= 50; sequence++) {
      const events = createDummyTrace(sequence, {
        routes: DEMO_ROUTES,
        errorRate: 0.3,
        random: Math.random,
        now: () => 0,
      });
      const { logs } = createDummyLogs(events, { traceId: `trace-${sequence}` }, NOW);
      const failures = events.filter((event) => event.status === "error");
      expect(logs.filter((log) => log.severity === "error")).toHaveLength(failures.length);
    }
  });
});
