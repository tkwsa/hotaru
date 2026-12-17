import type {
  CommunicationEvent,
  CommunicationEventListener,
  SubscribeCommunicationEvents,
} from "../model/communication-event.ts";

/**
 * 1 つの供給元を複数の購読者で共有する。
 * 最初の購読で供給元に接続し、最後の購読が解除されたら切断する。
 */
export function shareSubscription(
  subscribe: SubscribeCommunicationEvents,
): SubscribeCommunicationEvents {
  const listeners = new Set<CommunicationEventListener>();
  let disconnect: (() => void) | undefined;

  function broadcast(event: CommunicationEvent): void {
    for (const current of listeners) {
      current(event);
    }
  }

  return function subscribeShared(listener) {
    listeners.add(listener);
    disconnect ??= subscribe(broadcast);
    return function unsubscribe() {
      listeners.delete(listener);
      if (listeners.size > 0) {
        return;
      }
      disconnect?.();
      disconnect = undefined;
    };
  };
}
