import { describe, expect, it } from "vitest";
import type { Timeline } from "../../src/model/history.ts";
import { estimateRetention } from "../../src/model/retention.ts";

const MINUTE = 60_000;

function timeline(spanMs: number, count: number, capacity: number): Timeline {
  const kept = { recordedFrom: 0, to: spanMs, count, capacity, droppedCount: 0, lastRecordedAt: 0 };
  return { ...kept, from: 0, settledTo: spanMs, dropped: false, buckets: [] };
}

describe("estimateRetention", () => {
  it("assumes that calls keep coming as they did", () => {
    expect(estimateRetention(timeline(10 * MINUTE, 1000, 20_000))).toBe(200 * MINUTE);
  });

  it("is the time that is kept once the history is full", () => {
    expect(estimateRetention(timeline(30 * MINUTE, 50, 50))).toBe(30 * MINUTE);
  });

  it("waits until there is enough to go by", () => {
    expect(estimateRetention(timeline(MINUTE - 1, 1000, 20_000))).toBeUndefined();
    expect(estimateRetention(timeline(10 * MINUTE, 99, 20_000))).toBeUndefined();
    expect(estimateRetention(timeline(10 * MINUTE, 0, 0))).toBeUndefined();
  });
});
