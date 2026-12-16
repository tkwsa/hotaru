import { describe, expect, it } from "vitest";
import { MESSAGES, resolveLocale } from "./messages.ts";

describe("resolveLocale", () => {
  it("uses the first supported language in the browser's order", () => {
    expect(resolveLocale(["ja-JP", "en-US"])).toBe("ja");
    expect(resolveLocale(["ja"])).toBe("ja");
    expect(resolveLocale(["en-GB", "ja"])).toBe("en");
    expect(resolveLocale(["fr-FR", "JA-jp"])).toBe("ja");
  });

  it("falls back to English", () => {
    expect(resolveLocale(["fr-FR", "de"])).toBe("en");
    expect(resolveLocale([])).toBe("en");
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
