import { describe, expect, it } from "vitest";
import eventFixture from "../../../../schemas/fixtures/event-message.json?raw";
import snapshotFixture from "../../../../schemas/fixtures/snapshot-message.json?raw";
import statsFixture from "../../../../schemas/fixtures/stats-message.json?raw";
import { edgeKey } from "../../src/model/topology.ts";
import { parseServerMessage, ServerMessageError } from "../../src/transport/server-message.ts";

// fixture は Go 側のテストでも同じものを読み、エンコード結果と JSON Schema の両方と突き合わせている
describe("parseServerMessage", () => {
  it("parses the shared snapshot fixture", () => {
    expect(parseServerMessage(snapshotFixture)).toEqual({
      type: "snapshot",
      topology: {
        nodes: [
          { id: "api-gateway", label: "api-gateway" },
          { id: "order-service", label: "order-service" },
          { id: "postgresql", label: "postgresql", kind: "database" },
        ],
        edges: [
          { source: "api-gateway", target: "order-service" },
          { source: "order-service", target: "postgresql" },
        ],
      },
    });
  });

  it("parses the shared event fixture", () => {
    expect(parseServerMessage(eventFixture)).toEqual({
      type: "event",
      event: {
        id: "event-1",
        traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
        spanId: "00f067aa0ba902b7",
        parentSpanId: "b7ad6b7169203331",
        calleeSpanId: "53995c3f42cd8ad8",
        source: "api-gateway",
        sourcePlace: { instance: "gateway-5c4b-def34", host: "node-b" },
        target: "order-service",
        targetPlace: { instance: "order-7d9f-abc12", host: "node-a" },
        protocol: "http",
        operation: "POST /orders",
        startedAt: 1765713600000,
        durationMs: 12.5,
        status: "error",
      },
    });
  });

  it("parses the shared stats fixture", () => {
    const { type, calls, heldBack, routes: sent } = JSON.parse(statsFixture);
    const routes = sent.map((route: { durations: [number, number][] }) => ({
      ...route,
      durations: new Map(route.durations),
    }));
    const failures = new Map([
      [
        "order-service",
        {
          failureCount: 6,
          estimated: true,
          callCount: 20,
          since: 1765713600000,
          traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
          affected: ["api-gateway"],
          edges: new Set([edgeKey("api-gateway", "order-service")]),
          services: new Set(["api-gateway", "order-service"]),
        },
      ],
    ]);
    expect(parseServerMessage(statsFixture)).toEqual({
      type,
      report: { calls, heldBack, routes, failures },
    });
  });

  it.each([
    ["calls", -1],
    ["heldBack", 0.5],
    ["routes", [{ source: "a", target: "b" }]],
    ["failures", [{ service: "a" }]],
  ])("rejects stats with a malformed %s", (key, value) => {
    const message = { ...JSON.parse(statsFixture), [key]: value };
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(ServerMessageError);
  });

  it.each([[[[201, 1]]], [[[1]]], [[[1, -1]]], [[5]], [{}], [undefined]])(
    "rejects the durations %j",
    (durations) => {
      const message = JSON.parse(statsFixture);
      message.routes[0].durations = durations;
      expect(() => parseServerMessage(JSON.stringify(message))).toThrow(/durations/);
    },
  );

  it("accepts an event without a place, but not a malformed one", () => {
    const message = JSON.parse(eventFixture);
    message.event.targetPlace = "node-a";
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(ServerMessageError);
    message.event.targetPlace = { host: 1 };
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(ServerMessageError);
    delete message.event.targetPlace;
    expect(parseServerMessage(JSON.stringify(message))).toMatchObject({ event: { id: "event-1" } });
  });

  it("rejects a kind it does not know", () => {
    const message = JSON.parse(eventFixture);
    message.event.targetKind = "service-mesh";
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(/targetKind/);
  });

  it("accepts an event that does not tell what called it", () => {
    const message = JSON.parse(eventFixture);
    delete message.event.parentSpanId;
    delete message.event.calleeSpanId;
    expect(parseServerMessage(JSON.stringify(message))).toMatchObject({ event: { id: "event-1" } });
    message.event.parentSpanId = 1;
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(ServerMessageError);
  });

  it.each([
    ["not JSON", "{"],
    ["not an object", "[]"],
    ["unknown type", '{"type":"hello"}'],
    ["snapshot without edges", '{"type":"snapshot","topology":{"nodes":[]}}'],
    [
      "node with empty id",
      '{"type":"snapshot","topology":{"nodes":[{"id":"","label":""}],"edges":[]}}',
    ],
  ])("rejects %s", (_, data) => {
    expect(() => parseServerMessage(data)).toThrow(ServerMessageError);
  });

  it.each([
    ["startedAt", 1.5],
    ["durationMs", -1],
  ])("rejects an event with an out-of-range %s", (key, value) => {
    const message = JSON.parse(eventFixture);
    message.event[key] = value;
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(ServerMessageError);
  });

  it("rejects an event with an unknown status", () => {
    const message = JSON.parse(eventFixture);
    message.event.status = "timeout";
    expect(() => parseServerMessage(JSON.stringify(message))).toThrow(/status/);
  });
});
