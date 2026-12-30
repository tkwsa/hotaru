import { describe, expect, it } from "vitest";
import { DEMO_ROUTES, type DemoRoute } from "../../src/transport/demo-topology.ts";
import { createDummyTrace } from "../../src/transport/dummy-trace.ts";

const ROUTES: readonly DemoRoute[] = [
  { source: "b", target: "c", protocol: "grpc", operations: ["Call"] },
  { source: "a", target: "b", protocol: "http", operations: ["GET /x"] },
  { source: "b", target: "d", protocol: "kafka", operations: ["publish"] },
];

function sequenceRandom(values: readonly number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length] ?? 0;
}

describe("createDummyTrace", () => {
  it("follows the calls from the entry service in one trace", () => {
    const events = createDummyTrace(7, {
      routes: ROUTES,
      errorRate: 0,
      random: () => 0,
      now: () => 1000,
    });
    expect(events.map(({ id, source, target }) => [id, source, target])).toEqual([
      ["event-7-1", "a", "b"],
      ["event-7-2", "b", "c"],
      ["event-7-3", "b", "d"],
    ]);
    expect(events.map((event) => event.parentSpanId)).toEqual([
      undefined,
      "callee-7-1",
      "callee-7-1",
    ]);
    expect(new Set(events.map((event) => event.traceId))).toEqual(new Set(["trace-7"]));
    // 2 ms ずつ働く。b → d は待たないので a → b の所要時間に入らない
    expect(events.map(({ startedAt, durationMs }) => [startedAt, durationMs])).toEqual([
      [1000, 6],
      [1002, 2],
      [1006, 2],
    ]);
  });

  it("passes a failure up to the callers, except across a queue", () => {
    const base = { errorRate: 0.1, now: () => 0 };
    // 1 通信ごとに operation・所要時間・失敗の順で引く
    const failingCall = createDummyTrace(1, {
      ...base,
      routes: ROUTES.slice(0, 2),
      random: sequenceRandom([0, 0, 0.5, 0.5, 0, 0, 0.5, 0.05]),
    });
    expect(failingCall.map((event) => event.status)).toEqual(["error", "error"]);
    const failingConsumer = createDummyTrace(1, {
      ...base,
      routes: ROUTES.slice(1),
      random: sequenceRandom([0, 0, 0.5, 0.5, 0, 0, 0.5, 0.05]),
    });
    expect(failingConsumer.map((event) => event.status)).toEqual(["ok", "error"]);
  });

  it("starts demo requests at web and always calls something further", () => {
    for (let sequence = 1; sequence <= 50; sequence++) {
      const events = createDummyTrace(sequence, {
        routes: DEMO_ROUTES,
        errorRate: 0.1,
        random: Math.random,
        now: () => 0,
      });
      expect(events[0]?.source).toBe("web");
      expect(events.length).toBeGreaterThan(1);
    }
  });

  it("breaks only one of the pods of a faulty service", () => {
    const config = { routes: DEMO_ROUTES, errorRate: 0, random: Math.random, now: () => 0 };
    const failed = new Set<string | undefined>();
    const used = new Set<string | undefined>();
    for (let sequence = 1; sequence <= 100; sequence++) {
      const trouble = () => ({ service: "payment-service", kind: "failing" }) as const;
      for (const event of createDummyTrace(sequence, { ...config, trouble })) {
        if (event.target !== "payment-service") continue;
        used.add(event.targetPlace?.instance);
        if (event.status === "error") failed.add(event.targetPlace?.instance);
      }
    }
    expect(used.size).toBe(2);
    expect(failed.size).toBe(1);
  });

  it("makes the callers of a slow service wait, without failures", () => {
    const events = createDummyTrace(1, {
      routes: ROUTES.slice(0, 2),
      errorRate: 0,
      trouble: () => ({ service: "c", kind: "slow" }),
      random: () => 0,
      now: () => 0,
    });
    expect(events.map(({ durationMs, status }) => [durationMs, status])).toEqual([
      [1506, "ok"],
      [1502, "ok"],
    ]);
  });
});
