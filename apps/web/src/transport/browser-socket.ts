export type SocketHandlers = {
  onOpen: () => void;
  onMessage: (data: unknown) => void;
  onClose: () => void;
};

export type SocketLike = { close: () => void };

export type OpenSocket = (url: string, handlers: SocketHandlers) => SocketLike;

export type WebSocketSourceOptions = {
  url: string;
  minReconnectDelayMs?: number;
  maxReconnectDelayMs?: number;
  /** テストで差し替える。既定はブラウザの WebSocket。 */
  openSocket?: OpenSocket;
};

/** 1 回の接続。古い接続から遅れて届いた通知を見分けるのに、オブジェクトの同一性を使う */
export type Connection = { socket?: SocketLike };

/** ブラウザの WebSocket を開く。error の後には必ず close が来るので、再接続は close だけで扱う */
export function openBrowserSocket(url: string, handlers: SocketHandlers): SocketLike {
  const socket = new WebSocket(url);
  socket.addEventListener("open", handlers.onOpen);
  socket.addEventListener("message", function forwardMessage(event) {
    handlers.onMessage(event.data);
  });
  socket.addEventListener("close", handlers.onClose);
  return socket;
}

/**
 * 再接続の待ち時間。失敗が続くほど倍にして上限で止める。
 * サーバーが再起動したときに全員が同時につなぎに来ないよう、その半分から全部までの間でばらつかせる。
 */
export function reconnectDelayMs(attempt: number, minMs = 500, maxMs = 10_000): number {
  const longest = Math.min(maxMs, minMs * 2 ** attempt);
  return (longest / 2) * (1 + Math.random());
}

/**
 * WebSocket を開く（openSocket の既定はブラウザの WebSocket）。
 * 不正な URL などで作れなければ、ログに残して undefined を返す
 */
export function tryOpenSocket(
  openSocket: OpenSocket | undefined,
  url: string,
  handlers: SocketHandlers,
): SocketLike | undefined {
  try {
    return (openSocket ?? openBrowserSocket)(url, handlers);
  } catch (error) {
    console.error("Failed to open the WebSocket", error);
    return undefined;
  }
}
