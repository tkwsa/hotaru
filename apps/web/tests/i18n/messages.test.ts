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
    expect(MESSAGES.ja.detail.errorCount(1234)).toBe("1,234 件");
  });
});
