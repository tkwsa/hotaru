import type { PeerKind } from "./node-kind.ts";

export type CommunicationStatus = "ok" | "error";

/** サービスが動いている場所。少なくとも片方はある */
export type Place = {
  /** Pod・コンテナ・プロセス */
  instance?: string;
  /** マシンか、クラスターのノード */
  host?: string;
};

/** 可視化用に正規化した通信イベント。OpenTelemetry の Span をこの形に変換してから描画に渡す。 */
export type CommunicationEvent = {
  id: string;
  traceId: string;
  spanId: string;
  /** この通信が呼ばれた span。同じトレースで、これを calleeSpanId（か spanId）に持つ通信が呼び出し元 */
  parentSpanId?: string;
  /** この通信を受けて処理した span。受け側が記録を送らないとき（データベースなど）は無い */
  calleeSpanId?: string;

  source: string;
  /** 呼び出した側が動いている場所。分からなければ無い */
  sourcePlace?: Place;
  target: string;
  /** 受けた側が動いている場所。分からなければ無い */
  targetPlace?: Place;
  /** 受けた側の種類。自分の記録を送ってくるサービスなら無い */
  targetKind?: PeerKind;

  protocol: string;
  operation: string;

  startedAt: number;
  durationMs: number;

  status: CommunicationStatus;
};

/** 通信の両端のサービスと、それが動いている場所、受けた側の種類 */
export type CallEnds = Pick<
  CommunicationEvent,
  "source" | "sourcePlace" | "target" | "targetPlace" | "targetKind"
>;

export type CommunicationEventListener = (event: CommunicationEvent) => void;

/** 通信イベントの購読。戻り値の関数で購読を解除する。ダミー・WebSocket など供給元を問わない契約。 */
export type SubscribeCommunicationEvents = (listener: CommunicationEventListener) => Unsubscribe;

/** 購読を解除する。 */
export type Unsubscribe = () => void;
