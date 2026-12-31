/** 普段より遅い経路の文言 */
export type SlowMessages = {
  legendHint: string;
  /** 所要時間は書式を整えたもの */
  note: (source: string, target: string, usual: string, latency: string) => string;
};

export const EN_SLOW: SlowMessages = {
  legendHint: "Slower than usual: p95 of the last 30 s against the 10 min before",
  note(source, target, usual, latency) {
    return `${source} → ${target} is slower than usual: p95 ${usual} → ${latency}`;
  },
};

export const JA_SLOW: SlowMessages = {
  legendHint: "普段より遅い: 直近 30 秒の p95 を、その前の 10 分と比べる",
  note(source, target, usual, latency) {
    return `${source} → ${target} が普段より遅い: p95 ${usual} → ${latency}`;
  },
};
