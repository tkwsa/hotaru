import { describe, expect, it, vi } from "vitest";
import type { GoServer } from "../src/go-server.ts";
import { askGo } from "../src/request.ts";
import { stream, watch } from "../src/watch.ts";

type Listener = () => void;

function fakeSocket() {
  const listeners = new Map<string, Listener>();
  return {
    bufferedAmount: 0,
    send: vi.fn<(text: string) => void>(),
    close: vi.fn<(code: number, reason: string) => void>(),
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    fire: (type: string) => listeners.get(type)?.(),
  };
}

function open() {
  const socket = fakeSocket();
  const stop = vi.fn<() => void>();
  let send: (text: string) => void = () => {};
  const server = {
    watch: (given: typeof send) => {
      send = given;
      return stop;
    },
  } as unknown as GoServer;
  stream(server, socket as unknown as WebSocket);
  return { socket, stop, send };
}

describe("stream", () => {
  it("stops the Go side once, however the connection ends", () => {
    const { socket, stop, send } = open();
    send("a");
    socket.fire("error");
    socket.fire("close");
    send("b");
    expect(socket.send.mock.calls).toEqual([["a"]]);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("drops a browser that does not keep up", () => {
    const { socket, stop, send } = open();
    socket.bufferedAmount = 2 * 1024 * 1024;
    send("a");
    expect(socket.send).not.toHaveBeenCalled();
    expect(socket.close).toHaveBeenCalledWith(1013, "client fell behind");
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("does not throw into Go when the socket is broken", () => {
    const { socket, stop, send } = open();
    socket.send.mockImplementation(() => {
      throw new Error("closed");
    });
    expect(() => send("a")).not.toThrow();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("answers plain requests without watching", () => {
    expect(watch({} as GoServer, new Request("https://x/ws")).status).toBe(426);
  });
});

describe("askGo", () => {
  function server(answer: (done: Parameters<GoServer["serve"]>[5]) => void) {
    return {
      serve: (...args: Parameters<GoServer["serve"]>) => answer(args[5]),
    } as unknown as GoServer;
  }

  it("returns the answer, and 500 for one that no Response can hold", async () => {
    const ok = server((done) => done(204, [["X-A", "1"]], new Uint8Array()));
    expect((await askGo(ok, new Request("https://x/healthz"))).headers.get("X-A")).toBe("1");
    const broken = server((done) => done(9, [], new Uint8Array()));
    expect((await askGo(broken, new Request("https://x/"))).status).toBe(500);
  });

  it("refuses a large body before reading it", async () => {
    const headers = { "Content-Length": String(17 * 1024 * 1024) };
    const request = new Request("https://x/v1/traces", { method: "POST", headers, body: "x" });
    expect((await askGo({} as GoServer, request)).status).toBe(413);
  });

  it("fails when Go never answers", async () => {
    vi.useFakeTimers();
    const asked = askGo(
      server(() => {}),
      new Request("https://x/"),
    );
    const failed = expect(asked).rejects.toThrow("did not answer");
    await vi.advanceTimersByTimeAsync(46_000);
    await failed;
    vi.useRealTimers();
  });
});
