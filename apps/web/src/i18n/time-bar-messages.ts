/** 時間の帯の文言 */
export type TimeBarMessages = {
  label: string;
  time: string;
  live: string;
  hint: string;
  /** 記録の始まりの時刻 */
  recordedFrom: (clock: string) => string;
  /** 上限に達して古い通信を捨てたときの、記録の始まりの時刻 */
  droppedBefore: (clock: string) => string;
  now: string;
  play: string;
  pause: string;
  speed: string;
  goLive: string;
  failed: string;
  /** 帯の 1 区間の件数。clock は区間の始まりの時刻 */
  bucket: (clock: string, count: number, errors: number) => string;
};

export const EN_TIME_BAR: TimeBarMessages = {
  label: "Time travel",
  time: "Time",
  live: "Live",
  hint: "Click the bar to go back in time",
  recordedFrom(clock) {
    return `Recording since ${clock}`;
  },
  droppedBefore(clock) {
    return `History full: calls before ${clock} were dropped`;
  },
  now: "Now",
  play: "Play",
  pause: "Pause",
  speed: "Speed",
  goLive: "Back to live",
  failed: "Could not read the history. Retrying…",
  bucket(clock, count, errors) {
    const calls = `${count.toLocaleString("en")} ${count === 1 ? "call" : "calls"}`;
    return `${clock} / ${calls} / ${errors.toLocaleString("en")} ${errors === 1 ? "error" : "errors"}`;
  },
};

export const JA_TIME_BAR: TimeBarMessages = {
  label: "過去の通信",
  time: "時刻",
  live: "ライブ",
  hint: "帯をクリックすると、その時刻に戻る",
  recordedFrom(clock) {
    return `${clock} から記録`;
  },
  droppedBefore(clock) {
    return `上限に達したので、${clock} より前は消えた`;
  },
  now: "今",
  play: "再生",
  pause: "一時停止",
  speed: "速さ",
  goLive: "ライブに戻る",
  failed: "履歴を読めなかった。再試行中…",
  bucket(clock, count, errors) {
    return `${clock} / 通信 ${count.toLocaleString("ja")} 件 / 失敗 ${errors.toLocaleString("ja")} 件`;
  },
};
