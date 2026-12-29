import type { LogRecord, LogSeverity, LogsResult } from "../model/log-record.ts";
import { field, isBoolean, isInteger, isNonEmptyString, isString } from "./json-guards.ts";
import { arrayField, asObject } from "./parse-history.ts";

function isSeverity(value: unknown): value is LogSeverity {
  return value === "debug" || value === "info" || value === "warn" || value === "error";
}

function parseLog(value: unknown): LogRecord {
  const log = asObject(value);
  return {
    id: field(log, "id", isNonEmptyString, "a non-empty string"),
    time: field(log, "time", isInteger, "an integer"),
    service: field(log, "service", isString, "a string"),
    severity: field(log, "severity", isSeverity, "a severity"),
    body: field(log, "body", isString, "a string"),
    traceId: field(log, "traceId", isString, "a string"),
  };
}

export function parseLogs(value: unknown): LogsResult {
  const response = asObject(value);
  return {
    enabled: field(response, "enabled", isBoolean, "a boolean"),
    logs: arrayField(response, "logs").map(parseLog),
    truncated: field(response, "truncated", isBoolean, "a boolean"),
  };
}
