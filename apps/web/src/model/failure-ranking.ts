export type FailureCount = { count: number; errorCount: number };

/** 95% 信頼区間 */
const Z = 1.96;

/**
 * 失敗の割合が、少なくともどれくらいと言えるか（Wilson の信頼区間の下限）。
 * 1 件中 1 件の失敗より、15 件中 15 件の失敗を上に出すために使う。
 */
function certainErrorRate({ count, errorCount }: FailureCount): number {
  const rate = errorCount / count;
  const z2 = Z * Z;
  const margin = Z * Math.sqrt((rate * (1 - rate) + z2 / (4 * count)) / count);
  return Math.max(0, (rate + z2 / (2 * count) - margin) / (1 + z2 / count));
}

/** 失敗の割合が高い順。同じなら名前順にして、通信のたびに並びが変わらないようにする */
export function compareFailures(
  [keyA, a]: [string, FailureCount],
  [keyB, b]: [string, FailureCount],
): number {
  if (a.errorCount === 0 && b.errorCount === 0) {
    return keyA < keyB ? -1 : 1;
  }
  return certainErrorRate(b) - certainErrorRate(a) || (keyA < keyB ? -1 : 1);
}
