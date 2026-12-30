import type { Place } from "../model/communication-event.ts";
import {
  field,
  isObject,
  isOptionalString,
  type JsonObject,
  ServerMessageError,
} from "./json-guards.ts";

export function parsePlace(object: JsonObject, key: string): Place | undefined {
  const value = object[key];
  if (value === undefined) {
    return undefined;
  }
  if (!isObject(value)) {
    throw new ServerMessageError(`"${key}" must be an object`);
  }
  return {
    instance: field(value, "instance", isOptionalString, "a string"),
    host: field(value, "host", isOptionalString, "a string"),
  };
}
