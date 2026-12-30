import { describe, expect, it } from "vitest";
import { isLocale, MESSAGES } from "../../src/i18n/messages.ts";

describe("isLocale", () => {
  it("accepts only the supported languages", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("ja")).toBe(true);
    for (const value of ["fr", "EN", "ja-JP", "", null]) expect(isLocale(value)).toBe(false);
  });
});

describe("MESSAGES", () => {
  it("uses the singular for one in English", () => {
    expect(MESSAGES.en.detail.errorCount(1)).toBe("1 error");
    expect(MESSAGES.en.detail.errorCount(1234)).toBe("1,234 errors");
    expect(MESSAGES.en.canvas.renderStats(60, 1)).toBe("60 fps / 1 particle");
    expect(MESSAGES.en.traces.list.errorCount(1)).toBe("1 error in the trace");
    expect(MESSAGES.ja.detail.errorCount(1234)).toBe("1,234 件");
  });

  it("shows how many calls a failure rate is based on", () => {
    expect(MESSAGES.en.incident.summary(9, 25)).toBe(
      "9 of 25 calls failed here first in 30 s (36%)",
    );
    expect(MESSAGES.ja.incident.summary(9, 25)).toBe("30 秒間に 25 件中 9 件がここから失敗（36%）");
  });
});
