import type { RouteTraffic, TrafficReport } from "../model/traffic-report.ts";
import {
  field,
  isNonEmptyString,
  isNonNegativeInteger,
  isNonNegativeNumber,
  isObject,
  isOptionalKind,
  isString,
  type JsonObject,
  ServerMessageError,
} from "./json-guards.ts";
import { parseDurations } from "./parse-durations.ts";
import { parseFailures } from "./parse-failures.ts";
import { parsePlace } from "./parse-place.ts";

export function parseTraffic(message: JsonObject): TrafficReport {
  return {
    calls: field(message, "calls", isNonNegativeInteger, "a non-negative integer"),
    heldBack: field(message, "heldBack", isNonNegativeInteger, "a non-negative integer"),
    routes: field(message, "routes", Array.isArray, "an array").map(parseRoute),
    failures: parseFailures(message),
  };
}

function parseRoute(value: unknown): RouteTraffic {
  if (!isObject(value)) {
    throw new ServerMessageError("the traffic of a route must be an object");
  }
  return {
    source: field(value, "source", isNonEmptyString, "a non-empty string"),
    sourcePlace: parsePlace(value, "sourcePlace"),
    target: field(value, "target", isNonEmptyString, "a non-empty string"),
    targetPlace: parsePlace(value, "targetPlace"),
    targetKind: field(value, "targetKind", isOptionalKind, "a known kind"),
    protocol: field(value, "protocol", isString, "a string"),
    lastOperation: field(value, "lastOperation", isString, "a string"),
    count: field(value, "count", isNonNegativeInteger, "a non-negative integer"),
    errorCount: field(value, "errorCount", isNonNegativeInteger, "a non-negative integer"),
    totalDurationMs: field(value, "totalDurationMs", isNonNegativeNumber, "a non-negative number"),
    maxDurationMs: field(value, "maxDurationMs", isNonNegativeNumber, "a non-negative number"),
    durations: parseDurations(value),
  };
}
