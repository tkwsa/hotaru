import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import eventFixture from "../../../../schemas/fixtures/event-message.json?raw";
import snapshotFixture from "../../../../schemas/fixtures/snapshot-message.json?raw";
import statsFixture from "../../../../schemas/fixtures/stats-message.json?raw";
import type { SourceStatus } from "../../src/model/communication-source.ts";
import { reconnectDelayMs, type SocketHandlers } from "../../src/transport/browser-socket.ts";
import { createWebSocketSource } from "../../src/transport/websocket-source.ts";

type FakeSocket = SocketHandlers & { url: string; closed: boolean };

function fakeServer() {
  const sockets: FakeSocket[] = [];
  const openSocket = (url: string, handlers: SocketHandlers) => {
    const socket: FakeSocket = { ...handlers, url, closed: false };
    sockets.push(socket);
    return {
      close: () => {
        socket.closed = true;
      },
    };
  };
  const latest = (): FakeSocket => {
    const socket = sockets.at(-1);
    if (socket === undefined) throw new Error("no socket opened");
    return socket;
  };
  return { sockets, openSocket, latest };
}

describe("reconnectDelayMs", () => {
  it("doubles the delay and caps it", () => {
    vi.spyOn(Math, "random").mockReturnValue(1);
    expect([0, 1, 2, 3, 10].map((attempt) => reconnectDelayMs(attempt, 500, 3000))).toEqual([
      500, 1000, 2000, 3000, 3000,
    ]);
    vi.restoreAllMocks();
  });

  it("spreads the delay over the upper half", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    expect(reconnectDelayMs(1, 500, 3000)).toBe(500);
    random.mockReturnValue(0.5);
    expect(reconnectDelayMs(1, 500, 3000)).toBe(750);
    vi.restoreAllMocks();
  });
});

describe("createWebSocketSource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(1); // the longest delay
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("connects on the first subscriber and delivers the snapshot and events", () => {
    const server = fakeServer();
    const source = createWebSocketSource({ url: "ws://test/ws", openSocket: server.openSocket });
    expect(server.sockets).toHaveLength(0);

    const topologies = vi.fn();
    const events = vi.fn();
    source.subscribeTopology(topologies);
    source.subscribeEvents(events);
    expect(server.sockets).toHaveLength(1);
    expect(server.latest().url).toBe("ws://test/ws");

    server.latest().onOpen();
    server.latest().onMessage(snapshotFixture);
    server.latest().onMessage(eventFixture);
    expect(topologies).toHaveBeenCalledWith(
      expect.objectContaining({ edges: JSON.parse(snapshotFixture).topology.edges }),
    );
    expect(events).toHaveBeenCalledWith(expect.objectContaining({ id: "event-1" }));
  });

  it("delivers the traffic counted by the server", () => {
    const server = fakeServer();
    const source = createWebSocketSource({ url: "ws://test/ws", openSocket: server.openSocket });
    const traffic = vi.fn();
    const stop = source.subscribeTraffic(traffic);
    server.latest().onOpen();
    server.latest().onMessage(statsFixture);
    expect(traffic).toHaveBeenCalledWith(expect.objectContaining({ calls: 3, heldBack: 1 }));
    stop();
    expect(server.latest().closed).toBe(true);
  });

  it("replays the latest topology and status to late subscribers", () => {
    const server = fakeServer();
    const source = createWebSocketSource({ url: "ws://test/ws", openSocket: server.openSocket });
    source.subscribeEvents(vi.fn());
    server.latest().onOpen();
    server.latest().onMessage(snapshotFixture);

    const topologies = vi.fn();
    const statuses = vi.fn();
    source.subscribeTopology(topologies);
    source.subscribeStatus(statuses);
    expect(topologies).toHaveBeenCalledTimes(1);
    expect(statuses).toHaveBeenCalledWith("open");
  });

  it("ignores invalid messages", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const server = fakeServer();
    const source = createWebSocketSource({ url: "ws://test/ws", openSocket: server.openSocket });
    const events = vi.fn();
    source.subscribeEvents(events);
    server.latest().onMessage('{"type":"event","event":{}}');
    server.latest().onMessage(new ArrayBuffer(1));
    expect(events).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("reconnects with growing delays and resets them after a successful open", () => {
    const server = fakeServer();
    const source = createWebSocketSource({
      url: "ws://test/ws",
      openSocket: server.openSocket,
      minReconnectDelayMs: 100,
      maxReconnectDelayMs: 1000,
    });
    const statuses: SourceStatus[] = [];
    source.subscribeStatus((status) => statuses.push(status));

    server.latest().onClose();
    vi.advanceTimersByTime(99);
    expect(server.sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(server.sockets).toHaveLength(2);

    server.latest().onClose();
    vi.advanceTimersByTime(199);
    expect(server.sockets).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(server.sockets).toHaveLength(3);

    server.latest().onOpen();
    server.latest().onClose();
    vi.advanceTimersByTime(100);
    expect(server.sockets).toHaveLength(4);
    expect(statuses).toEqual(["connecting", "reconnecting", "open", "reconnecting"]);
  });

  it("retries with growing delays when the socket cannot be opened", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let attempts = 0;
    const source = createWebSocketSource({
      url: "ws://test/ws",
      openSocket: () => {
        attempts += 1;
        throw new SyntaxError("invalid URL");
      },
      minReconnectDelayMs: 100,
      maxReconnectDelayMs: 1000,
    });
    const statuses: SourceStatus[] = [];
    source.subscribeStatus((status) => statuses.push(status));

    expect(attempts).toBe(1);
    vi.advanceTimersByTime(100);
    expect(attempts).toBe(2);
    vi.advanceTimersByTime(199);
    expect(attempts).toBe(2);
    vi.advanceTimersByTime(1);
    expect(attempts).toBe(3);
    expect(statuses.at(-1)).toBe("reconnecting");
  });

  it("disconnects after the last subscriber leaves and stops reconnecting", () => {
    const server = fakeServer();
    const source = createWebSocketSource({ url: "ws://test/ws", openSocket: server.openSocket });
    const stopEvents = source.subscribeEvents(vi.fn());
    const stopStatus = source.subscribeStatus(vi.fn());
    const first = server.latest();

    stopEvents();
    expect(first.closed).toBe(false);
    stopStatus();
    expect(first.closed).toBe(true);

    first.onClose();
    vi.advanceTimersByTime(60_000);
    expect(server.sockets).toHaveLength(1);
  });

  it("does not reconnect when the last subscriber leaves while waiting to reconnect", () => {
    const server = fakeServer();
    const source = createWebSocketSource({ url: "ws://test/ws", openSocket: server.openSocket });
    const stop = source.subscribeEvents(vi.fn());
    server.latest().onClose();
    stop();
    vi.advanceTimersByTime(60_000);
    expect(server.sockets).toHaveLength(1);
  });
});
