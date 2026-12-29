import { afterEach, describe, expect, it, vi } from "vitest";
import eventFixture from "../../../../schemas/fixtures/event-message.json";
import traceFixture from "../../../../schemas/fixtures/trace-response.json";
import { ServerMessageError } from "../../src/transport/json-guards.ts";
import {
  createTraceHistory,
  parseTraceResponse,
  traceUrl,
} from "../../src/transport/trace-history.ts";

const LOCATION = { protocol: "http:", host: "localhost:8080" };
const SIGNAL = new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("traceUrl", () => {
  it.each([
    ["ws://localhost:8080/ws", "abc", "http://localhost:8080/api/traces/abc"],
    ["https://hotaru.example/ws", "abc", "https://hotaru.example/api/traces/abc"],
    ["wss://hotaru.example/ws", "a/b?c", "https://hotaru.example/api/traces/a%2Fb%3Fc"],
  ])("derives the API address from %s", (serverUrl, id, expected) => {
    expect(traceUrl(serverUrl, id)).toBe(expected);
  });
});

describe("parseTraceResponse", () => {
  it("parses the fixture shared with the server", () => {
    expect(parseTraceResponse(traceFixture)).toEqual([eventFixture.event]);
  });

  it.each([[null], [{}], [{ events: [{ id: "1" }] }]])("rejects %j", (value) => {
    expect(() => parseTraceResponse(value)).toThrow(ServerMessageError);
  });
});

describe("createTraceHistory", () => {
  it("has no history in the demo", () => {
    expect(createTraceHistory({ MODE: "production" }, LOCATION)).toBeUndefined();
  });

  it("asks the server and rejects when it fails", async () => {
    const fetchStub = vi
      .fn()
      .mockResolvedValueOnce(Response.json(traceFixture))
      .mockResolvedValueOnce(new Response("", { status: 502 }));
    vi.stubGlobal("fetch", fetchStub);
    const find = createTraceHistory({ MODE: "server" }, LOCATION);

    await expect(find?.("abc", SIGNAL)).resolves.toHaveLength(1);
    expect(fetchStub.mock.calls[0]?.[0]).toBe("http://localhost:8080/api/traces/abc");
    await expect(find?.("abc", SIGNAL)).rejects.toThrow("502");
  });
});
