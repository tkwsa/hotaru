import { describe, expect, it } from "vitest";
import { formatPercentile } from "../../src/features/inspector/format-traffic.ts";
import { bucketOf } from "../../src/model/durations.ts";
import { EMPTY_SUMMARY, type TrafficSummary } from "../../src/model/traffic-summary.ts";

function calls(count: number, ms: number): TrafficSummary {
  return {
    ...EMPTY_SUMMARY,
    count,
    maxDurationMs: ms,
    durations: new Map([[bucketOf(ms), count]]),
  };
}

describe("formatPercentile", () => {
  it("needs 20 calls for p95 and 100 for p99", () => {
    expect(formatPercentile(calls(1, 100), 50, "few")).toMatch(/^~\d+ ms$/);
    expect(formatPercentile(calls(19, 100), 95, "few")).toBe("few");
    expect(formatPercentile(calls(20, 100), 95, "few")).toMatch(/^~\d+ ms$/);
    expect(formatPercentile(calls(99, 100), 99, "few")).toBe("few");
    expect(formatPercentile(calls(100, 100), 99, "few")).toMatch(/^~\d+ ms$/);
  });

  it("tells no calls from too few, and never exceeds the longest call", () => {
    expect(formatPercentile(EMPTY_SUMMARY, 95, "few")).toBe("–");
    expect(formatPercentile(calls(20, 0), 95, "few")).toBe("~0.0 ms");
  });
});
