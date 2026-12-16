import type { CommunicationEvent } from "../model/communication-event.ts";
import type { CommunicationSource, SourceStatus } from "../model/communication-source.ts";
import type { Topology } from "../model/topology.ts";
import { ListenerSet } from "./listener-set.ts";

export type SourceHubHooks = {
  /** 購読が来るたびに呼ぶ。つながっていなければつなぐ */
  retain: () => void;
  /** 購読が解除されるたびに呼ぶ。subscriberCount が 0 なら切る */
  release: () => void;
};

/**
 * 供給元の購読者と、最後に届いたトポロジー・状態を持つ。
 * トポロジーと状態は、購読した直後に今の値を渡す（CommunicationSource の契約）。
 */
export class SourceHub implements CommunicationSource {
  private readonly events = new ListenerSet<CommunicationEvent>();
  private readonly topologies = new ListenerSet<Topology>();
  private readonly statuses = new ListenerSet<SourceStatus>();
  private readonly hooks: SourceHubHooks;
  private status: SourceStatus;
  private topology: Topology | undefined;

  constructor(status: SourceStatus, hooks: SourceHubHooks) {
    this.status = status;
    this.hooks = hooks;
  }

  get subscriberCount(): number {
    return this.events.size + this.topologies.size + this.statuses.size;
  }

  subscribeEvents(listener: (event: CommunicationEvent) => void): () => void {
    const unsubscribe = this.events.add(listener, this.hooks.release);
    this.hooks.retain();
    return unsubscribe;
  }

  subscribeTopology(listener: (topology: Topology) => void): () => void {
    const unsubscribe = this.topologies.add(listener, this.hooks.release);
    this.hooks.retain();
    if (this.topology !== undefined) {
      listener(this.topology);
    }
    return unsubscribe;
  }

  subscribeStatus(listener: (status: SourceStatus) => void): () => void {
    const unsubscribe = this.statuses.add(listener, this.hooks.release);
    this.hooks.retain();
    listener(this.status);
    return unsubscribe;
  }

  setStatus(next: SourceStatus): void {
    if (this.status !== next) {
      this.status = next;
      this.statuses.emit(next);
    }
  }

  publishTopology(topology: Topology): void {
    this.topology = topology;
    this.topologies.emit(topology);
  }

  publishEvent(event: CommunicationEvent): void {
    this.events.emit(event);
  }
}
