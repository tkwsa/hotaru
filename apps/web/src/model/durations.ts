/**
 * 所要時間の区切りごとの件数。件数は経路や期間をまたいで足せるので、分位数は足した後に求める。
 * サーバーは同じ区切りで apps/server/internal/traffic で数え、schemas/fixtures/duration-buckets.json で両方を確かめる。
 */
export type DurationCounts = ReadonlyMap<number, number>;

/** 区切り 0 はここまで。以降は BUCKET_GROWTH 倍ごとに区切るので、分位数の誤差は LAST_BUCKET を除いて 5% 以内になる */
const FIRST_BUCKET_MS = 0.1;
const BUCKET_GROWTH = 1.1;
/** 約 5 時間より長いものは、すべてここに入れる */
export const LAST_BUCKET = 200;

export function bucketOf(durationMs: number): number {
  if (durationMs <= FIRST_BUCKET_MS) {
    return 0;
  }
  const bucket = Math.ceil(Math.log(durationMs / FIRST_BUCKET_MS) / Math.log(BUCKET_GROWTH));
  return Math.min(bucket, LAST_BUCKET);
}

/** 区切りの両端からの誤差の割合が等しくなる値 */
function middleOf(bucket: number): number {
  return (FIRST_BUCKET_MS * BUCKET_GROWTH ** bucket * 2) / (1 + BUCKET_GROWTH);
}

/** other を counts に足し込む */
export function addDurations(counts: Map<number, number>, other: DurationCounts): void {
  for (const [bucket, count] of other) {
    counts.set(bucket, (counts.get(bucket) ?? 0) + count);
  }
}

/** 速いほうから数えて percent % の位置の所要時間。通信が無ければ undefined */
export function percentileOf(counts: DurationCounts, percent: number): number | undefined {
  let total = 0;
  for (const count of counts.values()) {
    total += count;
  }
  let remaining = Math.ceil((total * percent) / 100);
  for (const [bucket, count] of [...counts].sort(compareBuckets)) {
    remaining -= count;
    if (remaining <= 0) {
      return middleOf(bucket);
    }
  }
  return undefined;
}

function compareBuckets([a]: [number, number], [b]: [number, number]): number {
  return a - b;
}
