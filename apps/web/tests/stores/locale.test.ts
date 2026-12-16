import { afterEach, describe, expect, it, vi } from "vitest";

// ストアは読み込み時に保存値を読むので、localStorage を差し替えてからモジュールを読み直す
async function loadStore(storage: Partial<Storage>) {
  vi.stubGlobal("localStorage", storage);
  vi.resetModules();
  return (await import("../../src/stores/locale.ts")).useLocale;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useLocale", () => {
  it("starts in English when nothing valid is stored", async () => {
    for (const stored of [null, "fr", "__proto__"]) {
      const useLocale = await loadStore({ getItem: () => stored });
      expect(useLocale.getState().locale).toBe("en");
    }
  });

  it("restores the stored language and saves a new choice", async () => {
    const setItem = vi.fn();
    const useLocale = await loadStore({ getItem: () => "ja", setItem });
    expect(useLocale.getState().locale).toBe("ja");
    useLocale.getState().setLocale("en");
    expect(useLocale.getState().locale).toBe("en");
    expect(setItem).toHaveBeenCalledWith("hotaru.locale", "en");
  });

  it("still switches when the storage throws", async () => {
    const fail = () => {
      throw new Error("SecurityError");
    };
    const useLocale = await loadStore({ getItem: fail, setItem: fail });
    expect(useLocale.getState().locale).toBe("en");
    useLocale.getState().setLocale("ja");
    expect(useLocale.getState().locale).toBe("ja");
  });
});
