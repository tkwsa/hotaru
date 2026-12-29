import { describe, expect, it } from "vitest";
import { seekTarget } from "../../src/model/seek-target.ts";

describe("seekTarget", () => {
  it.each([
    ["an old time from live", 5000, true, 5000],
    ["a time just before now from live", 119_000, true, 99_000],
    ["an old time from the past", 5000, false, 5000],
    ["a time that is not settled from the past", 119_000, false, undefined],
  ])("handles %s", (_, time, isLive, expected) => {
    expect(seekTarget(time, isLive, 100_000)).toBe(expected);
  });
});
