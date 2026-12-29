import { describe, expect, it } from "vitest";
import { directionFor } from "../../src/engine/layout-direction.ts";

describe("directionFor", () => {
  it.each([
    ["a phone", 390, 572, "DOWN"],
    ["the demo embedded on a phone", 341, 217, "DOWN"],
    ["a desktop", 1280, 608, "RIGHT"],
    ["a tall desktop window", 900, 1200, "RIGHT"],
    ["a narrow but very low area", 454, 161, "RIGHT"],
  ])("suits %s", (_name, width, height, expected) => {
    expect(directionFor({ width, height })).toBe(expected);
  });
});
