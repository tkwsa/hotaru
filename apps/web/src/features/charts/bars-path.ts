/** 失敗が 1 件だけでも見えるように、棒の最低の高さを帯の高さに対する割合で決める */
const MIN_BAR = 0.08;

/** 棒を下端から描くパス。1 区間の幅を 1、帯の高さを 1 とする */
export function barsPath(values: readonly number[], max: number): string {
  let path = "";
  for (const [index, value] of values.entries()) {
    if (value > 0) {
      const height = Math.max(value / max, MIN_BAR);
      path += `M${index + 0.1} 1v${-height}h0.8v${height}z`;
    }
  }
  return path;
}
