import type { CommunicationSource } from "../model/communication-source.ts";
import type { Connection, WebSocketSourceOptions } from "./browser-socket.ts";
import { reconnectDelayMs, tryOpenSocket } from "./browser-socket.ts";
import { readServerMessage } from "./server-message.ts";
import { SourceHub } from "./source-hub.ts";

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
    closing?.socket?.close();
    this.failedAttempts = 0;
  }

  private connect(): void {
    this.reconnectTimer = undefined;
    const connection: Connection = {};
    this.connection = connection;
    const socket = tryOpenSocket(this.options.openSocket, this.options.url, {
      onOpen: this.handleOpen.bind(this, connection),
      onMessage: this.handleMessage.bind(this, connection),
      onClose: this.handleClose.bind(this, connection),
    });
    if (socket === undefined) {
      this.handleClose(connection); // 開けなかったときも、切れたときと同じく間隔を伸ばして再試行する
      return;
    }
    connection.socket = socket;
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
    } else if (message?.type === "stats") {
      this.hub.publishTraffic(message.report);
    }
  }

  private handleClose(connection: Connection): void {
    if (connection !== this.connection) {
      return;
    }
    this.connection = undefined;
    this.hub.setStatus("reconnecting");
    const { minReconnectDelayMs, maxReconnectDelayMs } = this.options;
    const delay = reconnectDelayMs(this.failedAttempts, minReconnectDelayMs, maxReconnectDelayMs);
    this.failedAttempts += 1;
    this.reconnectTimer = setTimeout(this.connect.bind(this), delay);
  }
}
