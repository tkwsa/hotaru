import type { Grouping } from "../model/grouping.ts";

/** 動いている場所の文言 */
export type PlaceMessages = {
  title: string;
  name: string;
  calls: string;
  errors: string;
  unknown: string;
  /** ホストの名前が届いていない相手をまとめたノード */
  unknownHost: string;
  unknownHostNote: string;
  omitted: (count: number) => string;
  /** ホストの詳細の見出し */
  services: string;
  /** グラフのまとめ方の切り替え */
  groupBy: string;
  grouping: Record<Grouping, string>;
};

export const EN_PLACES: PlaceMessages = {
  title: "Where it runs",
  name: "Place",
  calls: "Calls",
  errors: "Errors",
  unknown: "Unknown",
  unknownHost: "No host reported",
  unknownHostNote: "Everything that did not report a host name. It may be more than one host.",
  omitted(count) {
    return `${count.toLocaleString("en")} more not shown`;
  },
  services: "Services",
  groupBy: "Group by",
  grouping: { service: "Services", host: "Hosts" },
};

export const JA_PLACES: PlaceMessages = {
  title: "動いている場所",
  name: "場所",
  calls: "受信",
  errors: "失敗",
  unknown: "不明",
  unknownHost: "ホスト不明",
  unknownHostNote: "ホスト名が届いていない相手をまとめたもの。同じホストとは限らない",
  omitted(count) {
    return `ほか ${count.toLocaleString("ja")} 件は省略`;
  },
  services: "サービス",
  groupBy: "まとめ方",
  grouping: { service: "サービス", host: "ホスト" },
};
