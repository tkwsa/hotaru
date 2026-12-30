import type { PeerKind } from "../model/node-kind.ts";

/** 相手の種類の文言。「外部」とは言い切れないので、記録が届かないことだけを書く */
export type KindMessages = Record<PeerKind, string>;

export const EN_KINDS: KindMessages = {
  database: "Database",
  cache: "Cache",
  messaging: "Message destination",
  unreported: "Sends no telemetry (a third party or not instrumented)",
};

export const JA_KINDS: KindMessages = {
  database: "データベース",
  cache: "キャッシュ",
  messaging: "メッセージの宛先",
  unreported: "記録が届かない相手（社外か、計測を入れていないサービス）",
};
