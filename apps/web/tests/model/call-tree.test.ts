import { describe, expect, it } from "vitest";
import { orderByCaller } from "../../src/model/call-tree.ts";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";

function call(id: string, parentSpanId?: string, calleeSpanId?: string): CommunicationEvent {
  return {
    id,
    traceId: "t",
    spanId: `client-${id}`,
    parentSpanId,
    calleeSpanId,
    source: "a",
    target: "b",
    protocol: "http",
    operation: "",
    startedAt: 0,
    durationMs: 1,
    status: "ok",
  };
}

function outline(events: readonly CommunicationEvent[]): string[] {
  return orderByCaller(events).map(({ event, depth }) => "-".repeat(depth) + event.id);
}

describe("orderByCaller", () => {
  it("puts calls under the call they were made in, keeping their order", () => {
    expect(
      outline([
        call("root", undefined, "s-root"),
        call("orders", "s-root", "s-orders"),
        call("users", "s-root", "s-users"),
        call("charge", "s-orders"),
        call("lookup", "s-users"),
        call("insert", "s-orders"),
      ]),
    ).toEqual(["root", "-orders", "--charge", "--insert", "-users", "--lookup"]);
  });

  it("accepts a call made directly in the caller's own span", () => {
    expect(outline([call("rpc"), call("http", "client-rpc")])).toEqual(["rpc", "-http"]);
  });

  it("puts each consumer's calls under the message it received", () => {
    const toEmail = { ...call("email", undefined, "s-email"), spanId: "publish" };
    const toShipping = { ...call("shipping", undefined, "s-shipping"), spanId: "publish" };
    expect(outline([toEmail, toShipping, call("label", "s-shipping")])).toEqual([
      "email",
      "shipping",
      "-label",
    ]);
  });

  it("keeps calls whose caller is missing, unknown or circular", () => {
    expect(
      outline([
        call("lost", "never-arrived"),
        call("old"),
        { ...call("empty", ""), spanId: "" },
        call("x", "s-y", "s-x"),
        call("y", "s-x", "s-y"),
      ]),
    ).toEqual(["lost", "old", "empty", "x", "-y"]);
  });
});
