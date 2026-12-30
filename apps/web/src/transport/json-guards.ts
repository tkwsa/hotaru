import type { CommunicationEvent } from "../model/communication-event.ts";
import { PEER_KINDS, type PeerKind } from "../model/node-kind.ts";

/** サーバーからのメッセージが形式に合わないときに投げる */
export class ServerMessageError extends Error {
  override name = "ServerMessageError";
}

export type JsonObject = Record<string, unknown>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** object[key] を guard で確かめて返す。合わなければ ServerMessageError */
export function field<T>(
  object: JsonObject,
  key: string,
  guard: (value: unknown) => value is T,
  expected: string,
): T {
  const value = object[key];
  if (!guard(value)) {
    throw new ServerMessageError(`"${key}" must be ${expected}`);
  }
  return value;
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}

/** 無くてもよい項目 */
export function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || isString(value);
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

export function isNonEmptyString(value: unknown): value is string {
  return isString(value) && value !== "";
}

export function isInteger(value: unknown): value is number {
  return Number.isInteger(value);
}

export function isNonNegativeInteger(value: unknown): value is number {
  return isInteger(value) && value >= 0;
}

export function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

/** 知らない種類なら、普通のサービスと取り違えないよう形式の誤りにする */
export function isOptionalKind(value: unknown): value is PeerKind | undefined {
  const kinds: readonly unknown[] = PEER_KINDS;
  return value === undefined || kinds.includes(value);
}

export function isStatus(value: unknown): value is CommunicationEvent["status"] {
  return value === "ok" || value === "error";
}
