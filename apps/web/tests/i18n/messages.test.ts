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

  it("tells the state of all traffic with its base", () => {
    const { en, ja } = MESSAGES;
    expect(en.traffic.overview(9, 25)).toBe("9 of 25 failed (36.0%)");
    expect(ja.traffic.overview(1234, 5678)).toBe("5,678 件中 1,234 件が失敗（21.7%）");
    expect(en.traffic.perSecond(0.83)).toBe("0.8/s");
    expect(ja.traffic.perSecond(1234.5)).toBe("1,235 件/秒");
  });

  it("tells for how long calls are kept in one unit", () => {
    const { en, ja } = MESSAGES;
    expect(ja.timeBar.record.retention(60 * 60_000)).toContain("約 60 分残る");
    expect(en.timeBar.record.retention(60 * 60_000)).toContain("60 minutes");
    expect(en.timeBar.record.retention(47.9 * 3_600_000)).toContain("47 hours");
    expect(ja.timeBar.record.retention(72 * 3_600_000)).toContain("約 3 日残る");
  });

  it("shows how many calls a failure rate is based on", () => {
    expect(MESSAGES.en.incident.summary(9, 25, false)).toBe(
      "9 of 25 calls failed here first in 30 s (36%)",
    );
    expect(MESSAGES.ja.incident.summary(9, 25, false)).toBe(
      "30 秒間に 25 件中 9 件がここから失敗（36%）",
    );
  });

  it("does not show an estimate as an exact count", () => {
    expect(MESSAGES.en.incident.summary(9, 25, true)).toBe(
      "About 9 of 25 calls failed here first in 30 s (about 36%)",
    );
    expect(MESSAGES.ja.incident.summary(9, 25, true)).toBe(
      "30 秒間に 25 件中 約 9 件がここから失敗（約 36%）",
    );
  });
});
