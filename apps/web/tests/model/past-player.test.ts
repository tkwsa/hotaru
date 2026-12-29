import { afterEach, describe, expect, it, vi } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { PastPlayer } from "../../src/model/past-player.ts";

function eventAt(startedAt: number): CommunicationEvent {
  return {
    id: String(startedAt),
    traceId: "t",
    spanId: "s",
    source: "a",
    target: "b",
    protocol: "http",
    operation: "GET /",
    startedAt,
    durationMs: 1,
    status: "ok",
  };
}

/** 1 秒おきに通信がある履歴 */
function createPlayer(limit = Number.POSITIVE_INFINITY) {
  const played: number[] = [];
  const fetchEvents = vi.fn(async (from: number, to: number, _signal?: AbortSignal) => {
    const end = Math.min(to, from + limit);
    const events: CommunicationEvent[] = [];
    for (let at = Math.ceil(from / 1000) * 1000; at < end; at += 1000) {
      events.push(eventAt(at));
    }
    return { events, to: end };
  });
  const player = new PastPlayer({
    from: 10_000,
    fetchEvents,
    onEvents: (events) => played.push(...events.map((event) => event.startedAt)),
  });
  async function run(ms: number, speed: number) {
    for (let elapsed = 0; elapsed < ms; elapsed += 50) {
      player.advance(50, speed);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    }
  }
  return { player, played, fetchEvents, run };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PastPlayer", () => {
  it.each([
    ["at normal speed", 1, Number.POSITIVE_INFINITY],
    ["at 16x", 16, Number.POSITIVE_INFINITY],
    ["when the server returns less than asked", 4, 1500],
  ])("plays every event once and in order %s", async (_, speed, limit) => {
    const { player, played, run } = createPlayer(limit);
    await run(12_000, speed);
    const expected: number[] = [];
    for (let at = 10_000; at < player.position; at += 1000) {
      expected.push(at);
    }
    expect(expected.length).toBeGreaterThan(8);
    expect(played).toEqual(expected);
  });

  it("asks again at a slower pace when the history does not reach further yet", async () => {
    const { player, fetchEvents, run } = createPlayer();
    let settledTo = 12_000;
    fetchEvents.mockImplementation(async (from, to) => {
      const end = Math.max(from, Math.min(to, settledTo));
      return { events: from < end ? [eventAt(end - 1)] : [], to: end };
    });
    await run(5000, 1);
    expect(player.position).toBe(12_000);
    expect(fetchEvents.mock.calls.length).toBeLessThan(25);
    settledTo = 13_000;
    await run(2000, 1);
    expect(player.position).toBe(13_000);
  });

  it("waits for the choice of time to settle before it asks the server", async () => {
    const { fetchEvents, run } = createPlayer();
    await run(100, 1);
    expect(fetchEvents).not.toHaveBeenCalled();
    await run(100, 1);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
  });

  it("stays in place while the server fails and goes on afterwards", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { player, played, fetchEvents, run } = createPlayer();
    fetchEvents.mockRejectedValueOnce(new Error("down"));
    await run(1000, 1);
    expect([player.failed, player.position]).toEqual([true, 10_000]);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    await run(3000, 1);
    expect(player.failed).toBe(false);
    expect(played[0]).toBe(10_000);
  });

  it("does not report a failure after it was stopped", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { player, fetchEvents, run } = createPlayer();
    fetchEvents.mockImplementationOnce(
      (_from, _to, signal?: AbortSignal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    await run(200, 1);
    expect(fetchEvents).toHaveBeenCalledTimes(1);
    player.stop();
    await run(50, 1);
    expect(player.failed).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });
});
