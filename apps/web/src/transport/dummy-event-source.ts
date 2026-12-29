import type {
  CommunicationEvent,
  CommunicationEventListener,
} from "../model/communication-event.ts";
import type { DemoRoute } from "./demo-topology.ts";
import { createDummyTrace, type DummyTraceConfig } from "./dummy-trace.ts";

export type DummyEventSourceOptions = {
  routes: readonly DemoRoute[];
  intervalMs?: number;
  maxBurst?: number;
  /** 指定すると、ランダムな間隔ではなくこの件数/秒で一定に流す（性能計測用） */
  eventsPerSecond?: number;
  errorRate?: number;
  faultyService?: DummyTraceConfig["faultyService"];
  random?: () => number;
  now?: () => number;
};

const DEFAULT_INTERVAL_MS = 200;
/** 一定流量のときの既定の発生間隔 */
const STEADY_INTERVAL_MS = 50;
const DEFAULT_MAX_BURST = 3;
const DEFAULT_ERROR_RATE = 0.02;

/** 一定間隔でダミーの通信イベントを発生させる。戻り値の関数で停止する。 */
export function startDummyEventSource(
  options: DummyEventSourceOptions,
  listener: CommunicationEventListener,
): () => void {
  const config: DummyTraceConfig = {
    routes: options.routes,
    errorRate: options.errorRate ?? DEFAULT_ERROR_RATE,
    faultyService: options.faultyService,
    random: options.random ?? Math.random,
    now: options.now ?? Date.now,
  };
  const { eventsPerSecond } = options;
  const steady = eventsPerSecond !== undefined;
  const intervalMs = options.intervalMs ?? (steady ? STEADY_INTERVAL_MS : DEFAULT_INTERVAL_MS);
  const maxBurst = options.maxBurst ?? DEFAULT_MAX_BURST;
  // 一定流量のときは、1 回あたりの件数の端数を次に繰り越す
  let carry = 0;
  function nextBurst(): number {
    if (eventsPerSecond === undefined) {
      return 1 + Math.floor(config.random() * maxBurst);
    }
    carry += (eventsPerSecond * intervalMs) / 1000;
    const burst = Math.floor(carry);
    carry -= burst;
    return burst;
  }
  let sequence = 0;
  // 1 リクエスト分ずつ作り、開始順に少しずつ流す
  let pending: Iterator<CommunicationEvent> = [].values();
  function nextEvent(): CommunicationEvent {
    for (;;) {
      const { value, done } = pending.next();
      if (done !== true) {
        return value;
      }
      sequence += 1;
      pending = createDummyTrace(sequence, config).values();
    }
  }

  const timer = setInterval(function emitBurst() {
    const burst = nextBurst();
    for (let i = 0; i < burst; i++) {
      listener(nextEvent());
    }
  }, intervalMs);

  return function stop() {
    clearInterval(timer);
  };
}
