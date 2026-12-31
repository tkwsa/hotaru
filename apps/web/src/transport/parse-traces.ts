import type { TraceFilter, TraceListing, TraceSummary } from "../model/trace-summary.ts";
import {
  field,
  isBoolean,
  isInteger,
  isNonEmptyString,
  isNonNegativeInteger,
  isNonNegativeNumber,
  isString,
} from "./json-guards.ts";
import { arrayField, asObject } from "./parse-history.ts";

function parseTraceSummary(value: unknown): TraceSummary {
  const trace = asObject(value);
  return {
    id: field(trace, "traceId", isNonEmptyString, "a non-empty string"),
    operation: field(trace, "operation", isString, "a string"),
    startedAt: field(trace, "startedAt", isInteger, "an integer"),
    durationMs: field(trace, "durationMs", isNonNegativeNumber, "a non-negative number"),
    callCount: field(trace, "callCount", isNonNegativeInteger, "a non-negative integer"),
    errorCount: field(trace, "errorCount", isNonNegativeInteger, "a non-negative integer"),
    ownErrorCount: field(trace, "ownErrorCount", isNonNegativeInteger, "a non-negative integer"),
  };
}

export function parseTraces(value: unknown): TraceListing {
  const response = asObject(value);
  return {
    enabled: field(response, "enabled", isBoolean, "a boolean"),
    traces: arrayField(response, "traces").map(parseTraceSummary),
    hasMore: response.next !== undefined,
    recordedFrom: field(response, "recordedFrom", isInteger, "an integer"),
  };
}

/** /api/traces に渡す条件 */
export function traceQuery(filter: TraceFilter, limit: number): string {
  const { selection, errorsOnly, periodMs } = filter;
  const params = new URLSearchParams({ limit: String(limit) });
  if (selection.kind === "edge") {
    params.set("source", selection.source);
    params.set("target", selection.target);
  } else {
    params.set(selection.kind === "host" ? "host" : "service", selection.id);
  }
  if (errorsOnly) {
    params.set("failed", "true");
  }
  if (periodMs !== undefined) {
    // 起点はサーバーの時計で決める。ブラウザの時計はずれていることがある
    params.set("last", String(periodMs));
  }
  return params.toString();
}
