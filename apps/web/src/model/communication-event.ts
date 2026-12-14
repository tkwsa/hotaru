export type CommunicationStatus = "ok" | "error";

/** 可視化用に正規化した通信イベント。OpenTelemetry の Span をこの形に変換してから描画に渡す。 */
export type CommunicationEvent = {
  id: string;
  traceId: string;
  spanId: string;

  source: string;
  target: string;

  protocol: string;
  operation: string;

  startedAt: number;
  durationMs: number;

  status: CommunicationStatus;
};

export type CommunicationEventListener = (event: CommunicationEvent) => void;

/** 通信イベントの購読。戻り値の関数で購読を解除する。ダミー・WebSocket など供給元を問わない契約。 */
export type SubscribeCommunicationEvents = (listener: CommunicationEventListener) => Unsubscribe;

/** 購読を解除する。 */
export type Unsubscribe = () => void;
