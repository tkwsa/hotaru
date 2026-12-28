/** 10 ms 未満は小数 1 桁、それ以上は整数で出す */
export function formatDuration(durationMs: number): string {
  return `${durationMs.toFixed(durationMs < 10 ? 1 : 0)} ms`;
}
