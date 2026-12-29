import { describe, expect, it } from "vitest";
import { hasCaughtUp, seekTarget } from "../../src/model/seek-target.ts";

describe("seekTarget", () => {
  it.each([
    ["an old time from live", 5000, true, 5000],
    ["a time just before now from live", 119_000, true, 95_000],
    ["an old time from the past", 5000, false, 5000],
    ["a time that is not settled from the past", 119_000, false, undefined],
  ])("handles %s", (_, time, isLive, expected) => {
    expect(seekTarget(time, isLive, 100_000)).toBe(expected);
  });

  it("enters the past far enough back that it does not return to live at once", () => {
    const target = seekTarget(119_000, true, 100_000) ?? Number.POSITIVE_INFINITY;
    expect(hasCaughtUp(target, 100_000)).toBe(false);
  });
});

describe("hasCaughtUp", () => {
  it("does not wait for the very end, which moves on while events are being read", () => {
    expect(hasCaughtUp(97_000, 100_000)).toBe(false);
    expect(hasCaughtUp(98_500, 100_000)).toBe(true);
  });
});
