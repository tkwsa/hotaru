import type { RecentFailures, ServiceFailures } from "../model/service-failures.ts";
import { edgeKey } from "../model/topology.ts";
import {
  field,
  isBoolean,
  isInteger,
  isNonEmptyString,
  isNonNegativeInteger,
  isObject,
  isString,
  isStringArray,
  type JsonObject,
  ServerMessageError,
} from "./json-guards.ts";
import { parseEdge } from "./parse-topology.ts";

export function parseFailures(message: JsonObject): RecentFailures {
  return new Map(field(message, "failures", Array.isArray, "an array").map(parseService));
}

function parseService(value: unknown): [string, ServiceFailures] {
  if (!isObject(value)) {
    throw new ServerMessageError("the failures of a service must be an object");
  }
  const edges = new Set<string>();
  const services = new Set<string>();
  for (const route of field(value, "routes", Array.isArray, "an array")) {
    const { source, target } = parseEdge(route);
    edges.add(edgeKey(source, target));
    services.add(source).add(target);
  }
  return [
    field(value, "service", isNonEmptyString, "a non-empty string"),
    {
      failureCount: field(value, "failureCount", isNonNegativeInteger, "a non-negative integer"),
      estimated: field(value, "estimated", isBoolean, "a boolean"),
      callCount: field(value, "callCount", isNonNegativeInteger, "a non-negative integer"),
      since: field(value, "since", isInteger, "an integer"),
      traceId: field(value, "traceId", isString, "a string"),
      affected: field(value, "affected", isStringArray, "an array of strings"),
      edges,
      services,
    },
  ];
}
