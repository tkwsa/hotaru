import { afterEach, describe, expect, it, vi } from "vitest";
import logsFixture from "../../../../schemas/fixtures/logs-response.json";
import { createHistory } from "../../src/transport/history-api.ts";
import { ServerMessageError } from "../../src/transport/json-guards.ts";
import { parseLogs } from "../../src/transport/parse-logs.ts";

const LOCATION = { protocol: "http:", host: "localhost:8080" };
const SIGNAL = new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseLogs", () => {
  it("parses the fixture shared with the server", () => {
    expect(parseLogs(logsFixture)).toEqual(logsFixture);
  });

  it.each([
    [null],
    [{ logs: [] }],
    [{ ...logsFixture, logs: [{ ...logsFixture.logs[0], severity: "fatal" }] }],
  ])("rejects %j", (value) => {
    expect(() => parseLogs(value)).toThrow(ServerMessageError);
  });
});

describe("fetchLogs", () => {
  it("asks for the logs of a service or a trace", async () => {
    const fetchStub = vi.fn().mockImplementation(async () => Response.json(logsFixture));
    vi.stubGlobal("fetch", fetchStub);
    const { fetchLogs } = createHistory({ MODE: "server" }, LOCATION);
    await fetchLogs?.({ service: "a&b" }, SIGNAL);
    await fetchLogs?.({ traceId: "t1" }, SIGNAL);
    expect(fetchStub.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:8080/api/logs?service=a%26b",
      "http://localhost:8080/api/logs?trace=t1",
    ]);
  });

  it("is missing in the demo, which has no logs", () => {
    expect(createHistory({ MODE: "production" }, LOCATION).fetchLogs).toBeUndefined();
  });
});
