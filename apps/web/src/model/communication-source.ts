import type { SubscribeCommunicationEvents, Unsubscribe } from "./communication-event.ts";
import type { Topology } from "./topology.ts";
import type { TrafficReport } from "./traffic-report.ts";

/**
 * 供給元の状態。demo はブラウザ内のダミー生成、それ以外はサーバーとの接続状態。
 * reconnecting は接続が切れて再接続を待っている状態。
 */
export type SourceStatus = "demo" | "connecting" | "open" | "reconnecting";

/** トポロジーと通信イベントの供給元。ダミー・WebSocket など実装を問わない契約。 */
export type CommunicationSource = {
  /** 描画するための通信。多すぎるときは間引かれるので、件数を数えるのには使わない */
  subscribeEvents: SubscribeCommunicationEvents;
  /** 間引かれた分も含む通信の集計。前に渡したものからの増分を渡す */
  subscribeTraffic: (listener: (report: TrafficReport) => void) => Unsubscribe;
  /** 購読直後に現在のトポロジーがあれば即座に渡し、以後は差し替わるたびに渡す。 */
  subscribeTopology: (listener: (topology: Topology) => void) => Unsubscribe;
  /** 購読直後に現在の状態を渡し、以後は変わるたびに渡す。 */
  subscribeStatus: (listener: (status: SourceStatus) => void) => Unsubscribe;
};
