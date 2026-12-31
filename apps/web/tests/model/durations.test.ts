import { describe, expect, it } from "vitest";
import bucketCases from "../../../../schemas/fixtures/duration-buckets.json?raw";
import { addDurations, bucketOf, percentileOf } from "../../src/model/durations.ts";

function countsOf(durations: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const ms of durations) {
    counts.set(bucketOf(ms), (counts.get(bucketOf(ms)) ?? 0) + 1);
  }
  return counts;
}

function expectWithin5Percent(actual: number | undefined, expected: number) {
  expect(Math.abs((actual ?? Number.NaN) - expected) / expected).toBeLessThan(0.05);
}

const UNIFORM = Array.from({ length: 1000 }, (_, i) => i + 1);

describe("bucketOf", () => {
  it("puts durations in the same buckets as the server", () => {
    const cases: { durationMs: number; bucket: number }[] = JSON.parse(bucketCases);
    expect(cases.length).toBeGreaterThan(0);
    for (const { durationMs, bucket } of cases) {
      expect(bucketOf(durationMs), `${durationMs} ms`).toBe(bucket);
    }
  });
});

describe("percentileOf", () => {
  it("is within 5% for a uniform and a long-tailed distribution", () => {
    const longTailed = UNIFORM.map((n) => 20 / (1 - (n - 0.5) / 1000));
    for (const durations of [UNIFORM, longTailed]) {
      for (const percent of [50, 95, 99]) {
        expectWithin5Percent(
          percentileOf(countsOf(durations), percent),
          durations[percent * 10 - 1] ?? Number.NaN,
        );
      }
    }
  });

  it("does not let one outlier move p50 and p95", () => {
    const counts = countsOf([...Array.from({ length: 99 }, () => 10), 60_000]);
    expectWithin5Percent(percentileOf(counts, 50), 10);
    expectWithin5Percent(percentileOf(counts, 95), 10);
    expectWithin5Percent(percentileOf(counts, 100), 60_000);
  });

  it("knows nothing without calls, and one call is every percentile", () => {
    expect(percentileOf(new Map(), 95)).toBeUndefined();
    expectWithin5Percent(percentileOf(countsOf([200]), 50), 200);
    expectWithin5Percent(percentileOf(countsOf([200]), 99), 200);
  });
});

describe("addDurations", () => {
  it("gives the percentiles of all calls, not the average of percentiles", () => {
    const fast = countsOf(Array.from({ length: 990 }, () => 10));
    const slow = countsOf(Array.from({ length: 10 }, () => 1000));
    addDurations(fast, slow);
    expectWithin5Percent(percentileOf(fast, 95), 10);
    expectWithin5Percent(percentileOf(fast, 99), 10);
    expectWithin5Percent(percentileOf(fast, 100), 1000);
    expect(slow.size).toBe(1);
  });
});
