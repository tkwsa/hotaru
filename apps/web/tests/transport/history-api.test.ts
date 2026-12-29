import { afterEach, describe, expect, it, vi } from "vitest";
import eventFixture from "../../../../schemas/fixtures/event-message.json";
import eventsFixture from "../../../../schemas/fixtures/events-response.json";
import timelineFixture from "../../../../schemas/fixtures/timeline-response.json";
import traceFixture from "../../../../schemas/fixtures/trace-response.json";
import { apiUrl, createHistory } from "../../src/transport/history-api.ts";
import { ServerMessageError } from "../../src/transport/json-guards.ts";
import {
  parseTimeline,
  parseTraceResponse,
  parseWindow,
} from "../../src/transport/parse-history.ts";

const LOCATION = { protocol: "http:", host: "localhost:8080" };
const SIGNAL = new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiUrl", () => {
  it.each([
    ["ws://localhost:8080/ws", "http://localhost:8080/api/timeline"],
    ["https://hotaru.example/ws", "https://hotaru.example/api/timeline"],
    ["wss://hotaru.example/ws", "https://hotaru.example/api/timeline"],
  ])("derives the API address from %s", (serverUrl, expected) => {
    expect(apiUrl(serverUrl, "/api/timeline")).toBe(expected);
  });
});

describe("history responses", () => {
  it("parses the fixtures shared with the server", () => {
    expect(parseTraceResponse(traceFixture)).toEqual([eventFixture.event]);
    expect(parseTimeline(timelineFixture)).toEqual(timelineFixture);
    expect(parseWindow(eventsFixture)).toEqual(eventsFixture);
  });

  it.each([[null], [{}], [{ events: [{ id: "1" }], to: 1 }]])("rejects %j", (value) => {
    expect(() => parseTraceResponse(value)).toThrow(ServerMessageError);
    expect(() => parseTimeline(value)).toThrow(ServerMessageError);
    expect(() => parseWindow(value)).toThrow(ServerMessageError);
  });
});

describe("createHistory", () => {
  it("records in the browser in the demo", () => {
    expect(createHistory({ MODE: "production" }, LOCATION).record).toBeDefined();
    expect(createHistory({ MODE: "server" }, LOCATION).record).toBeUndefined();
  });

  it("asks the server and rejects when it fails", async () => {
    const fetchStub = vi
      .fn()
      .mockResolvedValueOnce(Response.json(traceFixture))
      .mockResolvedValueOnce(Response.json(eventsFixture))
      .mockResolvedValueOnce(new Response("", { status: 502 }));
    vi.stubGlobal("fetch", fetchStub);
    const history = createHistory({ MODE: "server" }, LOCATION);

    await expect(history.findTraceEvents("a/b?c", SIGNAL)).resolves.toHaveLength(1);
    await history.fetchEvents(1, 2, SIGNAL);
    expect(fetchStub.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:8080/api/traces/a%2Fb%3Fc",
      "http://localhost:8080/api/events?from=1&to=2",
    ]);
    await expect(history.fetchTimeline(SIGNAL)).rejects.toThrow("502");
  });
});
