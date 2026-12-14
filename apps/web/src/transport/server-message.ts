import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Topology, TopologyEdge, TopologyNode } from "../model/topology.ts";

/** サーバーから WebSocket で届くメッセージ。形式は schemas/server-message.schema.json。 */
export type ServerMessage =
  | { type: "snapshot"; topology: Topology }
  | { type: "event"; event: CommunicationEvent };

export class ServerMessageError extends Error {
  override name = "ServerMessageError";
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field<T>(
  object: JsonObject,
  key: string,
  guard: (value: unknown) => value is T,
  expected: string,
): T {
  const value = object[key];
  if (!guard(value)) throw new ServerMessageError(`"${key}" must be ${expected}`);
  return value;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNonEmptyString = (value: unknown): value is string => isString(value) && value !== "";
const isInteger = (value: unknown): value is number => Number.isInteger(value);
const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isStatus = (value: unknown): value is CommunicationEvent["status"] =>
  value === "ok" || value === "error";

function parseNode(value: unknown): TopologyNode {
  if (!isObject(value)) throw new ServerMessageError("a topology node must be an object");
  return {
    id: field(value, "id", isNonEmptyString, "a non-empty string"),
    label: field(value, "label", isString, "a string"),
  };
}

function parseEdge(value: unknown): TopologyEdge {
  if (!isObject(value)) throw new ServerMessageError("a topology edge must be an object");
  return {
    source: field(value, "source", isNonEmptyString, "a non-empty string"),
    target: field(value, "target", isNonEmptyString, "a non-empty string"),
  };
}

function parseTopology(value: unknown): Topology {
  if (!isObject(value)) throw new ServerMessageError('"topology" must be an object');
  const nodes = field(value, "nodes", Array.isArray, "an array");
  const edges = field(value, "edges", Array.isArray, "an array");
  return { nodes: nodes.map(parseNode), edges: edges.map(parseEdge) };
}

function parseEvent(value: unknown): CommunicationEvent {
  if (!isObject(value)) throw new ServerMessageError('"event" must be an object');
  return {
    id: field(value, "id", isNonEmptyString, "a non-empty string"),
    traceId: field(value, "traceId", isString, "a string"),
    spanId: field(value, "spanId", isString, "a string"),
    source: field(value, "source", isNonEmptyString, "a non-empty string"),
    target: field(value, "target", isNonEmptyString, "a non-empty string"),
    protocol: field(value, "protocol", isString, "a string"),
    operation: field(value, "operation", isString, "a string"),
    startedAt: field(value, "startedAt", isInteger, "an integer"),
    durationMs: field(value, "durationMs", isNonNegativeNumber, "a non-negative number"),
    status: field(value, "status", isStatus, '"ok" or "error"'),
  };
}

/** 受信した文字列を検証して ServerMessage にする。形式が違えば ServerMessageError を投げる。 */
export function parseServerMessage(data: string): ServerMessage {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    throw new ServerMessageError("not JSON");
  }
  if (!isObject(value)) throw new ServerMessageError("a message must be an object");
  switch (value.type) {
    case "snapshot":
      return { type: "snapshot", topology: parseTopology(value.topology) };
    case "event":
      return { type: "event", event: parseEvent(value.event) };
    default:
      throw new ServerMessageError(`unknown message type ${JSON.stringify(value.type)}`);
  }
}
