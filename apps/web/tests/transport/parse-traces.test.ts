import { describe, expect, it } from "vitest";
import fixture from "../../../../schemas/fixtures/traces-response.json";
import type { Selection } from "../../src/model/selection.ts";
import { ServerMessageError } from "../../src/transport/json-guards.ts";
import { parseTraces, traceQuery } from "../../src/transport/parse-traces.ts";

describe("parseTraces", () => {
  it("parses the fixture shared with the server", () => {
    const { traces, recordedFrom, ...rest } = parseTraces(fixture);
    expect(rest).toEqual({ enabled: true, hasMore: true });
    expect(recordedFrom).toBe(fixture.recordedFrom);
    expect(traces).toEqual([
      {
        id: "4bf92f3577b34da6a3ce929d0e0e4736",
        operation: "POST /orders",
        startedAt: 1765713600000,
        durationMs: 12.5,
        callCount: 1,
        errorCount: 1,
        ownErrorCount: 1,
      },
    ]);
    expect(parseTraces({ ...fixture, next: undefined }).hasMore).toBe(false);
  });

  it.each([[null], [{}], [{ ...fixture, traces: [{}] }]])("rejects %j", (value) => {
    expect(() => parseTraces(value)).toThrow(ServerMessageError);
  });
});

describe("traceQuery", () => {
  it.each<[Selection, string]>([
    [{ kind: "node", id: "a&b" }, "limit=10&service=a%26b"],
    [{ kind: "edge", source: "a", target: "b" }, "limit=10&source=a&target=b"],
    [{ kind: "host", id: "unknown" }, "limit=10&host=unknown"],
  ])("asks for %j", (selection, expected) => {
    expect(traceQuery({ selection, errorsOnly: false, periodMs: undefined }, 10, 0)).toBe(expected);
  });

  it("asks for failures and a period", () => {
    const selection: Selection = { kind: "node", id: "a" };
    expect(traceQuery({ selection, errorsOnly: true, periodMs: 1000 }, 5, 3000)).toBe(
      "limit=5&service=a&failed=true&from=2000",
    );
  });
});
