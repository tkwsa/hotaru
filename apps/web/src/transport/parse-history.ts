import type { CommunicationEvent } from "../model/communication-event.ts";
import type { HistoryWindow, Timeline, TimelineBucket } from "../model/history.ts";
import {
  field,
  isBoolean,
  isInteger,
  isNonNegativeNumber,
  isObject,
  type JsonObject,
  ServerMessageError,
} from "./json-guards.ts";
import { parseEvent } from "./parse-event.ts";

export function asObject(value: unknown): JsonObject {
  if (!isObject(value)) {
    throw new ServerMessageError("a response must be an object");
  }
  return value;
}

export function arrayField(object: JsonObject, key: string): unknown[] {
  const value = object[key];
  if (!Array.isArray(value)) {
    throw new ServerMessageError(`"${key}" must be an array`);
  }
  return value;
}

function parseBucket(value: unknown): TimelineBucket {
  const bucket = asObject(value);
  return {
    count: field(bucket, "count", isNonNegativeNumber, "a non-negative number"),
    errors: field(bucket, "errors", isNonNegativeNumber, "a non-negative number"),
  };
}

export function parseTraceResponse(value: unknown): CommunicationEvent[] {
  return arrayField(asObject(value), "events").map(parseEvent);
}

export function parseTimeline(value: unknown): Timeline {
  const timeline = asObject(value);
  return {
    from: field(timeline, "from", isInteger, "an integer"),
    to: field(timeline, "to", isInteger, "an integer"),
    settledTo: field(timeline, "settledTo", isInteger, "an integer"),
    recordedFrom: field(timeline, "recordedFrom", isInteger, "an integer"),
    dropped: field(timeline, "dropped", isBoolean, "a boolean"),
    count: field(timeline, "count", isNonNegativeNumber, "a non-negative number"),
    capacity: field(timeline, "capacity", isNonNegativeNumber, "a non-negative number"),
    droppedCount: field(timeline, "droppedCount", isNonNegativeNumber, "a non-negative number"),
    lastRecordedAt: field(timeline, "lastRecordedAt", isInteger, "an integer"),
    buckets: arrayField(timeline, "buckets").map(parseBucket),
  };
}

export function parseWindow(value: unknown): HistoryWindow {
  const window = asObject(value);
  return {
    events: arrayField(window, "events").map(parseEvent),
    to: field(window, "to", isInteger, "an integer"),
  };
}
