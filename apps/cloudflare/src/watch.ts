import type { GoServer } from "./go-server.ts";

const TRY_AGAIN_LATER = 1013;

/** 送りきれずに溜めてよい量。止まったタブのために、メモリを使い切らないようにする */
const MAX_BUFFERED_BYTES = 1024 * 1024;

/** ブラウザに通信を送り続ける */
export function watch(server: GoServer, request: Request): Response {
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Open this as a WebSocket.\n", { status: 426 });
  }
  const { 0: client, 1: socket } = new WebSocketPair();
  socket.accept();
  stream(server, socket);
  return new Response(null, { status: 101, webSocket: client });
}

/** send と end は Go から呼ばれる。例外を投げると Go ごと止まるので、中で受け止める */
export function stream(server: GoServer, socket: WebSocket): void {
  let stop: (() => void) | undefined;

  function end(reason: string): void {
    const stopOnce = stop;
    stop = undefined;
    stopOnce?.();
    try {
      socket.close(TRY_AGAIN_LATER, reason);
    } catch {
      // もう閉じている
    }
  }

  function send(text: string): void {
    if (stop === undefined) {
      return;
    }
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      end("client fell behind");
      return;
    }
    try {
      socket.send(text);
    } catch {
      end("connection lost");
    }
  }

  stop = server.watch(send, end);
  socket.addEventListener("close", end.bind(undefined, "closed"));
  socket.addEventListener("error", end.bind(undefined, "connection lost"));
}
