import type { CommunicationEvent } from "../model/communication-event.ts";
import {
  field,
  isInteger,
  isNonEmptyString,
  isNonNegativeNumber,
  isObject,
  isOptionalKind,
  isOptionalString,
  isStatus,
  isString,
  ServerMessageError,
} from "./json-guards.ts";
import { parsePlace } from "./parse-place.ts";

/** サーバーから届いた通信 1 件を検証する。形式が違えば ServerMessageError を投げる */
export function parseEvent(value: unknown): CommunicationEvent {
  if (!isObject(value)) {
    throw new ServerMessageError('"event" must be an object');
  }
  return {
    id: field(value, "id", isNonEmptyString, "a non-empty string"),
    traceId: field(value, "traceId", isString, "a string"),
    spanId: field(value, "spanId", isString, "a string"),
    parentSpanId: field(value, "parentSpanId", isOptionalString, "a string"),
    calleeSpanId: field(value, "calleeSpanId", isOptionalString, "a string"),
    source: field(value, "source", isNonEmptyString, "a non-empty string"),
    sourcePlace: parsePlace(value, "sourcePlace"),
    target: field(value, "target", isNonEmptyString, "a non-empty string"),
    targetPlace: parsePlace(value, "targetPlace"),
    targetKind: field(value, "targetKind", isOptionalKind, "a known kind"),
    protocol: field(value, "protocol", isString, "a string"),
    operation: field(value, "operation", isString, "a string"),
    startedAt: field(value, "startedAt", isInteger, "an integer"),
    durationMs: field(value, "durationMs", isNonNegativeNumber, "a non-negative number"),
    status: field(value, "status", isStatus, '"ok" or "error"'),
  };
}
