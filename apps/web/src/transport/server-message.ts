import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Topology } from "../model/topology.ts";
import type { TrafficReport } from "../model/traffic-report.ts";
import { isObject, ServerMessageError } from "./json-guards.ts";
import { parseEvent } from "./parse-event.ts";
import { parseTopology } from "./parse-topology.ts";
import { parseTraffic } from "./parse-traffic.ts";

export { ServerMessageError } from "./json-guards.ts";

/** サーバーから WebSocket で届くメッセージ。形式は schemas/server-message.schema.json。 */
export type ServerMessage =
  | { type: "snapshot"; topology: Topology }
  | { type: "event"; event: CommunicationEvent }
  | { type: "stats"; report: TrafficReport };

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
    case "stats":
      return { type: "stats", report: parseTraffic(value) };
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
