import type { CommunicationSource } from "../model/communication-source.ts";
import { type OpenSocket, openBrowserSocket, reconnectDelayMs } from "./browser-socket.ts";
import { readServerMessage } from "./server-message.ts";
import { SourceHub } from "./source-hub.ts";

export type WebSocketSourceOptions = {
  url: string;
  minReconnectDelayMs?: number;
  maxReconnectDelayMs?: number;
  /** テストで差し替える。既定はブラウザの WebSocket。 */
  openSocket?: OpenSocket;
};

/** 1 回の接続。古い接続から遅れて届いた通知を見分けるのに、オブジェクトの同一性を使う */
type Connection = { close: () => void };

/**
 * サーバーの /ws に接続し、スナップショットと通信イベントを配る。
 * 最初の購読で接続し、最後の購読が解除されたら切断する。切れたら間隔を伸ばしながら再接続する。
 */
export function createWebSocketSource(options: WebSocketSourceOptions): CommunicationSource {
  return new WebSocketConnector(options).hub;
}

class WebSocketConnector {
  readonly hub: SourceHub;
  private readonly options: WebSocketSourceOptions;
  private connection: Connection | undefined;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private failedAttempts = 0;

  constructor(options: WebSocketSourceOptions) {
    this.options = options;
    this.hub = new SourceHub("connecting", {
      retain: this.connectIfIdle.bind(this),
      release: this.closeIfUnused.bind(this),
    });
  }

  private connectIfIdle(): void {
    if (this.connection === undefined && this.reconnectTimer === undefined) {
      this.hub.setStatus("connecting");
      this.connect();
    }
  }

  private closeIfUnused(): void {
    if (this.hub.subscriberCount > 0) {
      return;
    }
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
    const closing = this.connection;
    this.connection = undefined;
    closing?.close();
    this.failedAttempts = 0;
  }

  private connect(): void {
    this.reconnectTimer = undefined;
    const openSocket = this.options.openSocket ?? openBrowserSocket;
    const connection: Connection = { close: noop };
    this.connection = connection;
    const socket = openSocket(this.options.url, {
      onOpen: this.handleOpen.bind(this, connection),
      onMessage: this.handleMessage.bind(this, connection),
      onClose: this.handleClose.bind(this, connection),
    });
    connection.close = socket.close.bind(socket);
  }

  private handleOpen(connection: Connection): void {
    if (connection === this.connection) {
      this.failedAttempts = 0;
      this.hub.setStatus("open");
    }
  }

  private handleMessage(connection: Connection, data: unknown): void {
    const message = connection === this.connection ? readServerMessage(data) : undefined;
    if (message?.type === "snapshot") {
      this.hub.publishTopology(message.topology);
    } else if (message?.type === "event") {
      this.hub.publishEvent(message.event);
    }
  }

  private handleClose(connection: Connection): void {
    if (connection !== this.connection) {
      return;
    }
    this.connection = undefined;
    this.hub.setStatus("reconnecting");
    const minMs = this.options.minReconnectDelayMs ?? 500;
    const maxMs = this.options.maxReconnectDelayMs ?? 10_000;
    const delay = reconnectDelayMs(this.failedAttempts, minMs, maxMs);
    this.failedAttempts += 1;
    this.reconnectTimer = setTimeout(this.connect.bind(this), delay);
  }
}

function noop(): void {}
