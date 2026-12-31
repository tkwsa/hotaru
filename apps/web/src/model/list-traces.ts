import type { CommunicationEvent } from "./communication-event.ts";
import { isCallOf } from "./grouping.ts";
import { isOwnCall } from "./own-errors.ts";
import type { TraceFilter, TraceSummary } from "./trace-summary.ts";

type Tally = TraceSummary & {
  ownErrorCount: number;
  firstDurationMs: number;
  endedAt: number;
  isMatched: boolean;
};

function startTally(event: CommunicationEvent): Tally {
  return {
    id: event.traceId,
    operation: event.operation,
    startedAt: event.startedAt,
    durationMs: 0,
    callCount: 0,
    errorCount: 0,
    ownErrorCount: 0,
    firstDurationMs: event.durationMs,
    endedAt: event.startedAt,
    isMatched: false,
  };
}

function add(tally: Tally, event: CommunicationEvent, filter: TraceFilter, from: number): void {
  const { startedAt, durationMs } = event;
  // 同時に始まったものは、長いほうが呼び出し元
  const isFirst =
    startedAt < tally.startedAt ||
    (startedAt === tally.startedAt && durationMs > tally.firstDurationMs);
  if (isFirst) {
    tally.startedAt = startedAt;
    tally.firstDurationMs = durationMs;
    tally.operation = event.operation;
  }
  tally.endedAt = Math.max(tally.endedAt, startedAt + durationMs);
  tally.callCount += 1;
  const isMatch = startedAt >= from && isCallOf(filter.selection, event);
  tally.isMatched ||= isMatch;
  if (event.status === "error") {
    tally.errorCount += 1;
    tally.ownErrorCount += isMatch && isOwnCall(filter.selection, event) ? 1 : 0;
  }
}

function compareNewest(a: Tally, b: Tally): number {
  return b.startedAt - a.startedAt || (a.id < b.id ? -1 : 1);
}

/** ブラウザの中の記録から、サーバーの /api/traces と同じ条件・順序でトレースを探す */
export function listTraces(
  events: readonly CommunicationEvent[],
  filter: TraceFilter,
  now: number,
): TraceSummary[] {
  const from = filter.periodMs === undefined ? 0 : now - filter.periodMs;
  const tallies = new Map<string, Tally>();
  for (const event of events) {
    if (event.traceId === "") {
      continue;
    }
    const tally = tallies.get(event.traceId) ?? startTally(event);
    tallies.set(event.traceId, tally);
    add(tally, event, filter, from);
  }
  return [...tallies.values()]
    .filter(function isAskedFor({ isMatched, errorCount }) {
      return isMatched && (!filter.errorsOnly || errorCount > 0);
    })
    .sort(compareNewest)
    .map(function summarize({ firstDurationMs: _first, endedAt, isMatched: _matched, ...summary }) {
      return { ...summary, durationMs: endedAt - summary.startedAt };
    });
}
