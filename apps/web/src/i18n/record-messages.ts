/** 履歴をどこまで持っているかの文言 */
export type RecordMessages = {
  /** 記録の始まりの時刻 */
  recordedFrom: (clock: string) => string;
  /** 上限に達して古い通信を捨てたときの、記録の始まりの時刻 */
  droppedBefore: (clock: string) => string;
  usage: (count: number, capacity: number) => string;
  dropped: (count: number) => string;
  lastRecorded: (clock: string) => string;
  /** 記録を始めてからの平均の量が続くとき、履歴に残る期間。急に増えると、これより短い */
  retention: (ms: number) => string;
  /** 履歴が消えるとき */
  lostOnRestart: string;
  lostOnReload: string;
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** 目安なので、いちばん合う単位 1 つで表す */
function inUnits(ms: number, locale: string): string {
  const [size, unit] =
    ms >= 2 * DAY_MS
      ? [DAY_MS, "day"]
      : ms >= 2 * HOUR_MS
        ? [HOUR_MS, "hour"]
        : [MINUTE_MS, "minute"];
  const value = Math.max(1, Math.floor(ms / size));
  return value.toLocaleString(locale, { style: "unit", unit, unitDisplay: "long" });
}

export const EN_RECORD: RecordMessages = {
  recordedFrom(clock) {
    return `Recording since ${clock}`;
  },
  droppedBefore(clock) {
    return `History full: kept since ${clock}`;
  },
  usage(count, capacity) {
    return `Keeps ${count.toLocaleString("en")} of at most ${capacity.toLocaleString("en")} calls`;
  },
  dropped(count) {
    return `${count.toLocaleString("en")} older ones were replaced`;
  },
  lastRecorded(clock) {
    return `The latest arrived at ${clock}`;
  },
  retention(ms) {
    return `At the average rate so far, a call stays for about ${inUnits(ms, "en")}`;
  },
  lostOnRestart: "Kept in memory only: a restart or a deploy of the server clears it",
  lostOnReload: "Kept in this page only: closing or reloading it clears it",
};

export const JA_RECORD: RecordMessages = {
  recordedFrom(clock) {
    return `${clock} から記録`;
  },
  droppedBefore(clock) {
    return `履歴は満杯。${clock} より前は消えた`;
  },
  usage(count, capacity) {
    return `通信 ${count.toLocaleString("ja")} 件を保存中（上限 ${capacity.toLocaleString("ja")} 件）`;
  },
  dropped(count) {
    return `古い ${count.toLocaleString("ja")} 件は上書きで消えた`;
  },
  lastRecorded(clock) {
    return `最後に届いたのは ${clock}`;
  },
  retention(ms) {
    return `これまでの平均の量だと、通信は約 ${inUnits(ms, "ja")}残る`;
  },
  lostOnRestart: "メモリにだけある。サーバーの再起動やデプロイで消える",
  lostOnReload: "このページの中にだけある。閉じるか読み込み直すと消える",
};
