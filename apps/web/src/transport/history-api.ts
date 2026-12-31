import { createEventHistory } from "../model/event-history.ts";
import type { History } from "../model/history.ts";
import { defaultServerUrl, type SourceEnv } from "./create-source.ts";
import { parseTimeline, parseTraceResponse, parseWindow } from "./parse-history.ts";
import { parseLogs } from "./parse-logs.ts";
import { parseTraces, traceQuery } from "./parse-traces.ts";

const TIMEOUT_MS = 10_000;

/** /ws と同じサーバーの API の場所 */
export function apiUrl(serverUrl: string, path: string): string {
  const url = new URL(path, serverUrl);
  url.protocol = url.protocol === "wss:" || url.protocol === "https:" ? "https:" : "http:";
  return url.href;
}

/** サーバーの履歴を読む。サーバーにつながないデモでは、ブラウザの中に記録する */
export function createHistory(
  env: SourceEnv,
  location: Pick<Location, "protocol" | "host">,
): History {
  if (env.MODE !== "server") {
    return createEventHistory();
  }
  const serverUrl = env.VITE_SERVER_URL || defaultServerUrl(location);

  async function get<T>(
    path: string,
    parse: (value: unknown) => T,
    signal: AbortSignal,
  ): Promise<T> {
    const response = await fetch(apiUrl(serverUrl, path), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
    if (!response.ok) {
      throw new Error(`The server answered ${response.status}`);
    }
    return parse(await response.json());
  }

  return {
    findTraceEvents(id, signal) {
      return get(`/api/traces/${encodeURIComponent(id)}`, parseTraceResponse, signal);
    },
    fetchTraces(filter, limit, signal) {
      return get(`/api/traces?${traceQuery(filter, limit, Date.now())}`, parseTraces, signal);
    },
    fetchTimeline(signal) {
      return get("/api/timeline", parseTimeline, signal);
    },
    fetchEvents(from, to, signal) {
      return get(`/api/events?from=${from}&to=${to}`, parseWindow, signal);
    },
    fetchLogs(query, signal) {
      const [key, value] =
        "service" in query ? ["service", query.service] : ["trace", query.traceId];
      return get(`/api/logs?${key}=${encodeURIComponent(value)}`, parseLogs, signal);
    },
  };
}
