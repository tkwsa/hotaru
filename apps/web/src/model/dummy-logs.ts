import type { CommunicationEvent } from "./communication-event.ts";
import type { LogQuery, LogRecord, LogsResult } from "./log-record.ts";

/** サーバー（internal/logs）と同じ上限 */
const MAX_OF_SERVICE = 20;
const MAX_OF_TRACE = 500;
/** 自分ではログを送らない相手。失敗は呼び出し元が書く */
const SILENT_PROTOCOLS: ReadonlySet<string> = new Set(["postgresql", "redis"]);
/** 受け取り側の処理を待たない通信。所要時間も失敗も呼び出し元に響かない */
export const ASYNC_PROTOCOL = "kafka";
const CAUSES = ["timed out", "connection refused", "too many requests"] as const;

/** 通信ごとに決まった原因を選ぶ。読み直すたびに変わらないようにする */
function causeOf({ id }: CommunicationEvent): string {
  let sum = 0;
  for (const character of id) {
    sum += character.charCodeAt(0);
  }
  return CAUSES[sum % CAUSES.length] ?? CAUSES[0];
}

/** 呼び出した先の失敗を、呼び出した span ごとにまとめる */
function failedCallees(events: readonly CommunicationEvent[]): ReadonlyMap<string, string> {
  const failed = new Map<string, string>();
  for (const { status, protocol, parentSpanId, target } of events) {
    if (status === "error" && protocol !== ASYNC_PROTOCOL && parentSpanId !== undefined) {
      failed.set(parentSpanId, target);
    }
  }
  return failed;
}

function describe(
  event: CommunicationEvent,
  failed: ReadonlyMap<string, string>,
): LogRecord | undefined {
  const isSilent = SILENT_PROTOCOLS.has(event.protocol);
  const { operation, target, status } = event;
  const base = {
    id: event.id,
    time: event.startedAt + event.durationMs,
    service: isSilent ? event.source : target,
    traceId: event.traceId,
  };
  if (status === "ok") {
    const body = `${operation} finished in ${event.durationMs} ms`;
    return isSilent ? undefined : { ...base, severity: "info", body };
  }
  if (isSilent) {
    return { ...base, severity: "error", body: `${target}: ${operation}: ${causeOf(event)}` };
  }
  const callee = failed.get(event.calleeSpanId ?? "");
  const cause = callee === undefined ? causeOf(event) : `${callee} returned an error`;
  return { ...base, severity: "error", body: `${operation} failed: ${cause}` };
}

function newestFirst(a: LogRecord, b: LogRecord): number {
  return b.time - a.time;
}

/** デモの通信から、各サービスが書いたはずのログを作る。通信と食い違わないよう、別には記録しない。until までに書かれたものを返す */
export function createDummyLogs(
  events: readonly CommunicationEvent[],
  query: LogQuery,
  until: number,
): LogsResult {
  const failed = failedCallees(events);
  const logs: LogRecord[] = [];
  for (const event of events) {
    const log = describe(event, failed);
    if (log === undefined || log.time > until) {
      continue;
    }
    if ("service" in query ? log.service === query.service : log.traceId === query.traceId) {
      logs.push(log);
    }
  }
  const limit = "service" in query ? MAX_OF_SERVICE : MAX_OF_TRACE;
  return {
    enabled: true,
    logs: logs.sort(newestFirst).slice(0, limit),
    truncated: logs.length > limit,
  };
}
