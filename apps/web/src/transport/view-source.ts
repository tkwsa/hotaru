import type { CallEnds, CommunicationEvent } from "../model/communication-event.ts";
import type { CommunicationSource } from "../model/communication-source.ts";
import type { TrafficReport } from "../model/traffic-report.ts";
import { ListenerSet } from "./listener-set.ts";

/**
 * グラフに見せる供給元。普段は今の通信をそのまま流し、過去を見ているあいだは代わりに履歴の通信を流す。
 * トポロジーと接続状態は、過去を見ているあいだも今のものを渡す。
 */
export class ViewSource implements CommunicationSource {
  readonly subscribeTopology: CommunicationSource["subscribeTopology"];
  readonly subscribeTraffic: CommunicationSource["subscribeTraffic"];
  readonly subscribeStatus: CommunicationSource["subscribeStatus"];
  readonly subscribeEvents = this.addEventListener.bind(this);
  private readonly live: CommunicationSource;
  private readonly pastEvents = new ListenerSet<CommunicationEvent>();
  private readonly jumps = new ListenerSet<void>();
  private isPast = false;

  constructor(live: CommunicationSource) {
    this.live = live;
    this.subscribeTopology = live.subscribeTopology;
    this.subscribeTraffic = live.subscribeTraffic;
    this.subscribeStatus = live.subscribeStatus;
  }

  private addEventListener(listener: (event: CommunicationEvent) => void): () => void {
    const passLive = this.passLive.bind(this, listener);
    const stopLive = this.live.subscribeEvents(passLive);
    return this.pastEvents.add(listener, stopLive);
  }

  /** 今の通信の経路。間引かれて 1 件も届かなかったものも含む。過去を見ているあいだは流さない */
  subscribeRoutes(listener: (ends: CallEnds) => void): () => void {
    const passRoutes = this.passRoutes.bind(this, listener);
    return this.live.subscribeTraffic(passRoutes);
  }

  private passRoutes(listener: (ends: CallEnds) => void, { routes }: TrafficReport): void {
    if (!this.isPast) {
      routes.forEach(listener);
    }
  }

  private passLive(listener: (event: CommunicationEvent) => void, event: CommunicationEvent): void {
    if (!this.isPast) {
      listener(event);
    }
  }

  /** 見ている時刻が飛ぶたびに呼ばれる。流れている途中の光の玉は、もう見ている時刻のものではない */
  subscribeJumps(listener: () => void): () => void {
    return this.jumps.add(listener, function ignore() {});
  }

  showPast(): void {
    this.isPast = true;
    this.jumps.emit();
  }

  showLive(): void {
    this.isPast = false;
    this.jumps.emit();
  }

  publishPast(event: CommunicationEvent): void {
    this.pastEvents.emit(event);
  }
}
