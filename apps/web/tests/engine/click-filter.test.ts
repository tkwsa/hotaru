import { describe, expect, it } from "vitest";
import { ClickFilter } from "../../src/engine/click-filter.ts";

describe("ClickFilter", () => {
  it.each([
    ["the second click of a double click", { x: 102, y: 100 }, 200, true],
    ["a later click on the same place", { x: 100, y: 100 }, 400, false],
    ["a quick click elsewhere", { x: 140, y: 100 }, 200, false],
  ])("tells %s", (_name, point, at, expected) => {
    const filter = new ClickFilter();
    expect(filter.isRepeat({ x: 100, y: 100 }, 0)).toBe(false);
    expect(filter.isRepeat(point, at)).toBe(expected);
  });
});
