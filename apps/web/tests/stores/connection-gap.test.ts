import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  measureGap,
  noteReport,
  selectMissedSeconds,
  useConnectionGap,
} from "../../src/stores/connection-gap.ts";

function missed(): number {
  return selectMissedSeconds(useConnectionGap.getState());
}

describe("measureGap", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useConnectionGap.setState({ missedMs: 0, countedTo: Date.now(), isMissing: false });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts from the last report, since a lost connection can go unnoticed", () => {
    measureGap("connecting");
    measureGap("open");
    noteReport();
    vi.advanceTimersByTime(60_000);
    measureGap("reconnecting");
    vi.advanceTimersByTime(5000);
    measureGap("reconnecting");
    expect(missed()).toBe(0);
    measureGap("open");
    expect(missed()).toBe(65);
  });

  it("does not count twice when the connection is lost again before a report", () => {
    noteReport();
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(10_000);
      measureGap("reconnecting");
      measureGap("open");
    }
    expect(missed()).toBe(30);
  });

  it("adds up, and includes a server that could not be reached at first", () => {
    measureGap("connecting");
    measureGap("reconnecting");
    vi.advanceTimersByTime(3000);
    measureGap("open");
    noteReport();
    measureGap("reconnecting");
    vi.advanceTimersByTime(4000);
    measureGap("open");
    expect(missed()).toBe(7);
  });
});
