import { describe, expect, it } from "vitest";
import type {
  CommunicationEvent,
  CommunicationStatus,
} from "../../src/model/communication-event.ts";
import { createEventHistory } from "../../src/model/event-history.ts";

const NOW = 1_000_000;

function call(
  id: string,
  startedAt: number,
  status: CommunicationStatus = "ok",
): CommunicationEvent {
  return {
    id,
    traceId: `trace-${id[0]}`,
    spanId: id,
    source: "a",
    target: "b",
    protocol: "http",
    operation: "GET /",
    startedAt,
    durationMs: 1,
    status,
  };
}

function historyOf(
  events: CommunicationEvent[],
  capacity?: number,
): ReturnType<typeof createEventHistory> {
  const history = createEventHistory(capacity, () => NOW);
  events.forEach(history.record);
  return history;
}

function ids(events: readonly CommunicationEvent[]): string[] {
  return events.map((event) => event.id);
}

describe("createEventHistory", () => {
  it("tells how full it is", async () => {
    expect(await historyOf([], 2).fetchTimeline()).toMatchObject({ count: 0, lastRecordedAt: 0 });
    const events = [call("a1", NOW - 3), call("a2", NOW - 2), call("a3", NOW - 1)];
    expect(await historyOf(events, 2).fetchTimeline()).toMatchObject({
      count: 2,
      capacity: 2,
      dropped: true,
      droppedCount: 1,
      lastRecordedAt: NOW,
    });
  });

  it("counts calls and errors over at least 15 seconds", async () => {
    const empty = await historyOf([]).fetchTimeline();
    expect(empty).toMatchObject({ from: NOW - 15_000, to: NOW, settledTo: NOW - 3000 });
    expect(empty.buckets).toHaveLength(120);

    const { buckets } = await historyOf([
      call("a1", NOW - 15_000),
      call("a2", NOW - 14_999, "error"),
      call("b1", NOW - 1),
      call("b2", NOW + 50),
    ]).fetchTimeline();
    expect(buckets[0]).toEqual({ count: 2, errors: 1 });
    expect(buckets.at(-1)).toEqual({ count: 1, errors: 0 });
  });

  it("starts the timeline at the oldest call it still keeps", async () => {
    const events = [call("a1", NOW - 60_000), call("a2", NOW - 40_000), call("a3", NOW - 20_000)];
    const all = await historyOf(events).fetchTimeline();
    expect(all).toMatchObject({ from: NOW - 60_000, dropped: false, recordedFrom: NOW });
    const full = historyOf(events, 2);
    const kept = NOW - 40_000;
    expect(await full.fetchTimeline()).toMatchObject({
      from: kept,
      dropped: true,
      recordedFrom: kept,
    });
    expect(ids(await full.findTraceEvents("trace-a"))).toEqual(["a2", "a3"]);
  });

  it("returns the calls of a window in start order", async () => {
    const history = historyOf([
      call("a1", NOW - 9000),
      call("a2", NOW - 7000),
      call("b1", NOW - 8000),
      call("b2", NOW - 6000),
    ]);
    const { events, to } = await history.fetchEvents(NOW - 9000, NOW - 6000);
    expect(ids(events)).toEqual(["a1", "b1", "a2"]);
    expect(to).toBe(NOW - 6000);
  });

  it("holds back the time whose calls may still arrive", async () => {
    const history = historyOf([call("a1", NOW - 3001), call("a2", NOW - 3000)]);
    const { events, to } = await history.fetchEvents(NOW - 5000, NOW);
    expect(ids(events)).toEqual(["a1"]);
    expect(to).toBe(NOW - 3000);
    expect(await history.fetchEvents(NOW - 1000, NOW)).toEqual({ events: [], to: NOW - 1000 });
  });

  it("finds the calls of a trace", async () => {
    const history = historyOf([call("a2", NOW - 1), call("b1", NOW - 3), call("a1", NOW - 2)]);
    expect(ids(await history.findTraceEvents("trace-a"))).toEqual(["a1", "a2"]);
    expect(await history.findTraceEvents("trace-z")).toEqual([]);
  });

  it("works when its functions are passed on by themselves, as the app does", async () => {
    const { record, findTraceEvents, fetchTimeline, fetchEvents, fetchLogs } = createEventHistory();
    record(call("a1", 0));
    expect(await findTraceEvents("trace-a")).toHaveLength(1);
    expect((await fetchTimeline()).buckets[0]?.count).toBe(1);
    expect((await fetchEvents(0, 1)).events).toHaveLength(1);
    expect((await fetchLogs({ service: "b" })).logs).toHaveLength(1);
  });

  it("holds back the logs of requests whose calls may still arrive", async () => {
    const history = historyOf([call("a1", NOW - 3001), call("a2", NOW - 3000)]);
    const { logs } = await history.fetchLogs({ service: "b" });
    expect(logs.map((log) => log.id)).toEqual(["a1"]);
  });
});
