import { type DurationCounts, LAST_BUCKET } from "../model/durations.ts";
import { field, isNonNegativeInteger, type JsonObject, ServerMessageError } from "./json-guards.ts";

export function parseDurations(route: JsonObject): DurationCounts {
  return new Map(field(route, "durations", Array.isArray, "an array").map(parsePair));
}

function parsePair(value: unknown): [number, number] {
  const [bucket, count]: unknown[] = Array.isArray(value) ? value : [];
  if (!isNonNegativeInteger(bucket) || bucket > LAST_BUCKET || !isNonNegativeInteger(count)) {
    throw new ServerMessageError('"durations" must have pairs of a bucket and a count');
  }
  return [bucket, count];
}
