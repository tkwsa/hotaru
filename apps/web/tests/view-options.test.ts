import { describe, expect, it } from "vitest";
import { MAX_DEMO_EVENTS_PER_SECOND, parseViewOptions } from "../src/view-options.ts";

describe("parseViewOptions", () => {
  it("reads ?stats and ?rate=", () => {
    expect(parseViewOptions("?stats&rate=12.5")).toEqual({
      showStats: true,
      demoEventsPerSecond: 12.5,
    });
    expect(parseViewOptions("")).toEqual({ showStats: false, demoEventsPerSecond: undefined });
  });

  it("ignores an invalid rate and caps a large one", () => {
    for (const search of ["?rate=abc", "?rate=0", "?rate=-5", "?rate="]) {
      expect(parseViewOptions(search).demoEventsPerSecond).toBeUndefined();
    }
    expect(parseViewOptions("?rate=999999").demoEventsPerSecond).toBe(MAX_DEMO_EVENTS_PER_SECOND);
  });
});
