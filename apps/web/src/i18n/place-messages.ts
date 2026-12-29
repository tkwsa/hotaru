/** 動いている場所の文言 */
export type PlaceMessages = {
  title: string;
  name: string;
  calls: string;
  errors: string;
  unknown: string;
  omitted: (count: number) => string;
};

export const EN_PLACES: PlaceMessages = {
  title: "Where it runs",
  name: "Place",
  calls: "Calls",
  errors: "Errors",
  unknown: "Unknown",
  omitted(count) {
    return `${count.toLocaleString("en")} more not shown`;
  },
};

export const JA_PLACES: PlaceMessages = {
  title: "動いている場所",
  name: "場所",
  calls: "受信",
  errors: "失敗",
  unknown: "不明",
  omitted(count) {
    return `ほか ${count.toLocaleString("ja")} か所は省略`;
  },
};
