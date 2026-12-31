import type { CommunicationEvent } from "./communication-event.ts";
import type { TimelineBucket } from "./history.ts";

const BUCKET_COUNT = 120;

/** from から to までを等分して、それぞれの区間に始まった通信を数える */
export function countBuckets(
  events: readonly CommunicationEvent[],
  from: number,
  to: number,
): TimelineBucket[] {
  const buckets = Array.from({ length: BUCKET_COUNT }, function createBucket(): TimelineBucket {
    return { count: 0, errors: 0 };
  });
  for (const { startedAt, status } of events) {
    const bucket = buckets[Math.floor(((startedAt - from) * BUCKET_COUNT) / (to - from))];
    if (bucket !== undefined) {
      bucket.count += 1;
      bucket.errors += status === "error" ? 1 : 0;
    }
  }
  return buckets;
}
