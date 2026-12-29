import type { CommunicationEvent } from "../model/communication-event.ts";
import type { FindTraceEvents } from "../model/trace-history.ts";
import { defaultServerUrl, type SourceEnv } from "./create-source.ts";
import { isObject, ServerMessageError } from "./json-guards.ts";
import { parseEvent } from "./parse-event.ts";

const TIMEOUT_MS = 10_000;

/** /ws と同じサーバーの API の場所 */
export function traceUrl(serverUrl: string, id: string): string {
  const url = new URL(`/api/traces/${encodeURIComponent(id)}`, serverUrl);
  url.protocol = url.protocol === "wss:" || url.protocol === "https:" ? "https:" : "http:";
  return url.href;
}

export function parseTraceResponse(value: unknown): CommunicationEvent[] {
  if (!isObject(value) || !Array.isArray(value.events)) {
    throw new ServerMessageError('"events" must be an array');
  }
  return value.events.map(parseEvent);
}

/** サーバーの履歴からトレースを探す関数を作る。サーバーにつながないデモでは undefined */
export function createTraceHistory(
  env: SourceEnv,
  location: Pick<Location, "protocol" | "host">,
): FindTraceEvents | undefined {
  if (env.MODE !== "server") {
    return undefined;
  }
  const serverUrl = env.VITE_SERVER_URL || defaultServerUrl(location);
  return async function findTraceEvents(id, signal) {
    const response = await fetch(traceUrl(serverUrl, id), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
    if (!response.ok) {
      throw new Error(`The server answered ${response.status}`);
    }
    return parseTraceResponse(await response.json());
  };
}
