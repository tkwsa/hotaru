import type {
  CommunicationEvent,
  CommunicationEventListener,
} from "../model/communication-event.ts";
import type { DemoRoute } from "./demo-topology.ts";

export type DummyEventSourceOptions = {
  routes: readonly DemoRoute[];
  intervalMs?: number;
  maxBurst?: number;
  /** 指定すると、ランダムな間隔ではなくこの件数/秒で一定に流す（性能計測用） */
  eventsPerSecond?: number;
  errorRate?: number;
  random?: () => number;
  now?: () => number;
};

const DEFAULT_INTERVAL_MS = 200;
/** 一定流量のときの既定の発生間隔 */
const STEADY_INTERVAL_MS = 50;
const DEFAULT_MAX_BURST = 3;
const DEFAULT_ERROR_RATE = 0.05;
const MIN_COMMUNICATION_MS = 2;
const MAX_COMMUNICATION_MS = 400;

type DummyEventConfig = {
  routes: readonly DemoRoute[];
  errorRate: number;
  random: () => number;
  now: () => number;
};

function pick<T>(items: readonly T[], random: () => number): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) {
    throw new Error("Cannot pick from an empty list");
  }
  return item;
}

export function createDummyEvent(sequence: number, config: DummyEventConfig): CommunicationEvent {
  const { routes, errorRate, random, now } = config;
  const route = pick(routes, random);
  return {
    id: `event-${sequence}`,
    traceId: `trace-${sequence}`,
    spanId: `span-${sequence}`,
    source: route.source,
    target: route.target,
    protocol: route.protocol,
    operation: pick(route.operations, random),
    startedAt: now(),
    durationMs: Math.round(
      MIN_COMMUNICATION_MS + random() * (MAX_COMMUNICATION_MS - MIN_COMMUNICATION_MS),
    ),
    status: random() < errorRate ? "error" : "ok",
  };
}

/** 一定間隔でダミーの通信イベントを発生させる。戻り値の関数で停止する。 */
export function startDummyEventSource(
  options: DummyEventSourceOptions,
  listener: CommunicationEventListener,
): () => void {
  const config: DummyEventConfig = {
    routes: options.routes,
    errorRate: options.errorRate ?? DEFAULT_ERROR_RATE,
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

  const timer = setInterval(function emitBurst() {
    const burst = nextBurst();
    for (let i = 0; i < burst; i++) {
      sequence += 1;
      listener(createDummyEvent(sequence, config));
    }
  }, intervalMs);

  return function stop() {
    clearInterval(timer);
  };
}
