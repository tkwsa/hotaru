export type SocketHandlers = {
  onOpen: () => void;
  onMessage: (data: unknown) => void;
  onClose: () => void;
};

export type SocketLike = { close: () => void };

export type OpenSocket = (url: string, handlers: SocketHandlers) => SocketLike;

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

/** 再接続の待ち時間。失敗が続くほど倍にして上限で止める。 */
export function reconnectDelayMs(attempt: number, minMs: number, maxMs: number): number {
  return Math.min(maxMs, minMs * 2 ** attempt);
}
