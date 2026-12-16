import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Topology } from "../model/topology.ts";
import {
  field,
  isInteger,
  isNonEmptyString,
  isNonNegativeNumber,
  isObject,
  isStatus,
  isString,
  ServerMessageError,
} from "./json-guards.ts";
import { parseTopology } from "./parse-topology.ts";

export { ServerMessageError } from "./json-guards.ts";

/** サーバーから WebSocket で届くメッセージ。形式は schemas/server-message.schema.json。 */
export type ServerMessage =
  | { type: "snapshot"; topology: Topology }
  | { type: "event"; event: CommunicationEvent };

function parseEvent(value: unknown): CommunicationEvent {
  if (!isObject(value)) {
    throw new ServerMessageError('"event" must be an object');
  }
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
  if (!isObject(value)) {
    throw new ServerMessageError("a message must be an object");
  }
  switch (value.type) {
    case "snapshot":
      return { type: "snapshot", topology: parseTopology(value.topology) };
    case "event":
      return { type: "event", event: parseEvent(value.event) };
    default:
      throw new ServerMessageError(`unknown message type ${JSON.stringify(value.type)}`);
  }
}

/** WebSocket で受けたデータを読む。テキストでない・形式が違うメッセージは警告して捨てる */
export function readServerMessage(data: unknown): ServerMessage | undefined {
  if (typeof data !== "string") {
    console.warn("Ignored a non-text WebSocket message");
    return undefined;
  }
  try {
    return parseServerMessage(data);
  } catch (error) {
    console.warn("Ignored an invalid server message", error);
    return undefined;
  }
}
