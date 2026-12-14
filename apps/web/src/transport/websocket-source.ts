import type { CommunicationEventListener } from "../model/communication-event.ts";
import type { CommunicationSource, SourceStatus } from "../model/communication-source.ts";
import type { Topology } from "../model/topology.ts";
import { parseServerMessage } from "./server-message.ts";

export type SocketHandlers = {
  onOpen: () => void;
  onMessage: (data: unknown) => void;
  onClose: () => void;
};

export type SocketLike = { close: () => void };

export type WebSocketSourceOptions = {
  url: string;
  minReconnectDelayMs?: number;
  maxReconnectDelayMs?: number;
  /** テストで差し替える。既定はブラウザの WebSocket。 */
  openSocket?: (url: string, handlers: SocketHandlers) => SocketLike;
};

const DEFAULT_MIN_RECONNECT_DELAY_MS = 500;
const DEFAULT_MAX_RECONNECT_DELAY_MS = 10_000;

function openBrowserSocket(url: string, handlers: SocketHandlers): SocketLike {
  const socket = new WebSocket(url);
  socket.addEventListener("open", handlers.onOpen);
  socket.addEventListener("message", (event) => handlers.onMessage(event.data));
  // error の後には必ず close が来るので、再接続は close だけで扱う
  socket.addEventListener("close", handlers.onClose);
  return socket;
}

/** 再接続の待ち時間。失敗が続くほど倍にして上限で止める。 */
export function reconnectDelayMs(attempt: number, minMs: number, maxMs: number): number {
  return Math.min(maxMs, minMs * 2 ** attempt);
}

/**
 * サーバーの /ws に接続し、スナップショットと通信イベントを配る。
 * 最初の購読で接続し、最後の購読が解除されたら切断する。切れたら間隔を伸ばしながら再接続する。
 */
export function createWebSocketSource(options: WebSocketSourceOptions): CommunicationSource {
  const minDelay = options.minReconnectDelayMs ?? DEFAULT_MIN_RECONNECT_DELAY_MS;
  const maxDelay = options.maxReconnectDelayMs ?? DEFAULT_MAX_RECONNECT_DELAY_MS;
  const openSocket = options.openSocket ?? openBrowserSocket;

  const eventListeners = new Set<CommunicationEventListener>();
  const topologyListeners = new Set<(topology: Topology) => void>();
  const statusListeners = new Set<(status: SourceStatus) => void>();

  let socket: SocketLike | undefined;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let failedAttempts = 0;
  let status: SourceStatus = "connecting";
  let topology: Topology | undefined;

  const subscriberCount = () => eventListeners.size + topologyListeners.size + statusListeners.size;

  function setStatus(next: SourceStatus): void {
    if (status === next) return;
    status = next;
    for (const listener of statusListeners) listener(next);
  }

  function handleMessage(data: unknown): void {
    if (typeof data !== "string") {
      console.warn("Ignored a non-text WebSocket message");
      return;
    }
    let message: ReturnType<typeof parseServerMessage>;
    try {
      message = parseServerMessage(data);
    } catch (error) {
      console.warn("Ignored an invalid server message", error);
      return;
    }
    if (message.type === "snapshot") {
      topology = message.topology;
      for (const listener of topologyListeners) listener(message.topology);
    } else {
      for (const listener of eventListeners) listener(message.event);
    }
  }

  function connect(): void {
    const current = openSocket(options.url, {
      onOpen: () => {
        if (socket !== current) return;
        failedAttempts = 0;
        setStatus("open");
      },
      onMessage: (data) => {
        if (socket === current) handleMessage(data);
      },
      onClose: () => {
        if (socket !== current) return;
        socket = undefined;
        setStatus("reconnecting");
        const delay = reconnectDelayMs(failedAttempts, minDelay, maxDelay);
        failedAttempts += 1;
        reconnectTimer = setTimeout(() => {
          reconnectTimer = undefined;
          connect();
        }, delay);
      },
    });
    socket = current;
  }

  function retain(): void {
    if (socket !== undefined || reconnectTimer !== undefined) return;
    setStatus("connecting");
    connect();
  }

  function release(): void {
    if (subscriberCount() > 0) return;
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
    const closing = socket;
    socket = undefined;
    closing?.close();
    failedAttempts = 0;
  }

  function subscribe<T>(listeners: Set<T>, listener: T, replay: () => void): () => void {
    listeners.add(listener);
    retain();
    replay();
    return () => {
      listeners.delete(listener);
      release();
    };
  }

  return {
    subscribeEvents: (listener) => subscribe(eventListeners, listener, () => {}),
    subscribeTopology: (listener) =>
      subscribe(topologyListeners, listener, () => {
        if (topology !== undefined) listener(topology);
      }),
    subscribeStatus: (listener) => subscribe(statusListeners, listener, () => listener(status)),
  };
}
