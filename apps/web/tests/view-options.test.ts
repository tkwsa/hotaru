import { describe, expect, it } from "vitest";
import { MAX_DEMO_EVENTS_PER_SECOND, parseViewOptions } from "../src/view-options.ts";

describe("parseViewOptions", () => {
  it("reads ?stats and ?rate=", () => {
    expect(parseViewOptions("?stats&rate=12.5")).toEqual({
      showStats: true,
      demoEventsPerSecond: 12.5,
      demoScenario: "auto",
    });
    expect(parseViewOptions("")).toEqual({
      showStats: false,
      demoEventsPerSecond: undefined,
      demoScenario: "auto",
    });
  });

  it("reads ?scenario= and falls back to the automatic one", () => {
    expect(parseViewOptions("?scenario=database").demoScenario).toBe("database");
    expect(parseViewOptions("?scenario=unknown").demoScenario).toBe("auto");
  });

  it("ignores an invalid rate and caps a large one", () => {
    for (const search of ["?rate=abc", "?rate=0", "?rate=-5", "?rate="]) {
      expect(parseViewOptions(search).demoEventsPerSecond).toBeUndefined();
    }
    expect(parseViewOptions("?rate=999999").demoEventsPerSecond).toBe(MAX_DEMO_EVENTS_PER_SECOND);
  });
});
