import type { CommunicationEvent } from "../model/communication-event.ts";
import type { CommunicationSource } from "../model/communication-source.ts";
import { ListenerSet } from "./listener-set.ts";

/**
 * グラフに見せる供給元。普段は今の通信をそのまま流し、過去を見ているあいだは代わりに履歴の通信を流す。
 * トポロジーと接続状態は、過去を見ているあいだも今のものを渡す。
 */
export class ViewSource implements CommunicationSource {
  readonly subscribeTopology: CommunicationSource["subscribeTopology"];
  readonly subscribeStatus: CommunicationSource["subscribeStatus"];
  readonly subscribeEvents = this.addEventListener.bind(this);
  private readonly live: CommunicationSource;
  private readonly pastEvents = new ListenerSet<CommunicationEvent>();
  private readonly jumps = new ListenerSet<void>();
  private isPast = false;

  constructor(live: CommunicationSource) {
    this.live = live;
    this.subscribeTopology = live.subscribeTopology;
    this.subscribeStatus = live.subscribeStatus;
  }

  private addEventListener(listener: (event: CommunicationEvent) => void): () => void {
    const passLive = this.passLive.bind(this, listener);
    const stopLive = this.live.subscribeEvents(passLive);
    return this.pastEvents.add(listener, stopLive);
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
