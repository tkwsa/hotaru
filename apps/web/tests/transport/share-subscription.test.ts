import { describe, expect, it, vi } from "vitest";
import type {
  CommunicationEvent,
  CommunicationEventListener,
} from "../../src/model/communication-event.ts";
import { shareSubscription } from "../../src/transport/share-subscription.ts";

const EVENT: CommunicationEvent = {
  id: "1",
  traceId: "t",
  spanId: "s",
  source: "a",
  target: "b",
  protocol: "http",
  operation: "GET /",
  startedAt: 0,
  durationMs: 1,
  status: "ok",
};

function fakeSource() {
  let emit: CommunicationEventListener | undefined;
  const stop = vi.fn(() => {
    emit = undefined;
  });
  const subscribe = vi.fn((listener: CommunicationEventListener) => {
    emit = listener;
    return stop;
  });
  return { subscribe, stop, emit: (event: CommunicationEvent) => emit?.(event) };
}

describe("shareSubscription", () => {
  it("connects once and fans out to every listener", () => {
    const source = fakeSource();
    const shared = shareSubscription(source.subscribe);
    const first = vi.fn();
    const second = vi.fn();
    shared(first);
    shared(second);
    source.emit(EVENT);
    expect(source.subscribe).toHaveBeenCalledTimes(1);
    expect(first).toHaveBeenCalledWith(EVENT);
    expect(second).toHaveBeenCalledWith(EVENT);
  });

  it("disconnects after the last listener leaves and reconnects on demand", () => {
    const source = fakeSource();
    const shared = shareSubscription(source.subscribe);
    const unsubscribeFirst = shared(vi.fn());
    const unsubscribeSecond = shared(vi.fn());
    unsubscribeFirst();
    expect(source.stop).not.toHaveBeenCalled();
    unsubscribeSecond();
    expect(source.stop).toHaveBeenCalledTimes(1);
    shared(vi.fn());
    expect(source.subscribe).toHaveBeenCalledTimes(2);
  });
});
