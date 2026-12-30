import type { CommunicationEvent } from "../model/communication-event.ts";
import { ASYNC_PROTOCOL } from "../model/dummy-logs.ts";
import { demoPlaceOf } from "./demo-places.ts";
import type { DemoRoute } from "./demo-topology.ts";

export type DummyTraceConfig = {
  routes: readonly DemoRoute[];
  /** 通信ごとに、それ自体が失敗する確率。失敗は呼び出し元へも伝わる */
  errorRate: number;
  /** 今、障害を起こしているサービス */
  faultyService?: () => string | undefined;
  random: () => number;
  now: () => number;
};

/** 呼び出し先がさらに呼ぶ経路を、それぞれ選ぶ確率 */
const CALL_PROBABILITY = 0.7;
/** 障害を起こしているサービスの、壊れた Pod への通信が失敗する確率 */
const FAULT_ERROR_RATE = 0.9;
const MIN_WORK_MS = 2;
const MAX_WORK_MS = 60;

function pick<T>(items: readonly T[], random: () => number): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) {
    throw new Error("Cannot pick from an empty list");
  }
  return item;
}

/** どこからも呼ばれないサービスから出る経路。リクエストの入口になる */
function entryRoutes(routes: readonly DemoRoute[]): DemoRoute[] {
  const targets = new Set<string>();
  for (const route of routes) {
    targets.add(route.target);
  }
  return routes.filter(function startsOutside(route) {
    return !targets.has(route.source);
  });
}

/** 入口から呼び出しをたどって、1 リクエスト分の通信を開始順に作る。routes は循環しないこと */
export function createDummyTrace(sequence: number, config: DummyTraceConfig): CommunicationEvent[] {
  const { routes, errorRate, random, now } = config;
  const events: CommunicationEvent[] = [];
  const faulty = config.faultyService?.();

  function work(): number {
    return Math.round(MIN_WORK_MS + random() * (MAX_WORK_MS - MIN_WORK_MS));
  }

  function nextRoutes(service: string): readonly DemoRoute[] {
    const candidates = routes.filter(function startsHere(route) {
      return route.source === service;
    });
    const chosen = candidates.filter(function isCalled() {
      return random() < CALL_PROBABILITY;
    });
    return chosen.length > 0 || candidates.length === 0 ? chosen : [pick(candidates, random)];
  }

  function call(
    route: DemoRoute,
    startedAt: number,
    caller?: CommunicationEvent,
  ): CommunicationEvent {
    const id = `${sequence}-${events.length + 1}`;
    const { place, isFragile } = demoPlaceOf(route.target, sequence + events.length);
    const isBroken = route.target === faulty && isFragile;
    const event: CommunicationEvent = {
      id: `event-${id}`,
      traceId: `trace-${sequence}`,
      spanId: `span-${id}`,
      parentSpanId: caller?.calleeSpanId,
      calleeSpanId: `callee-${id}`,
      source: route.source,
      sourcePlace: caller?.targetPlace,
      target: route.target,
      targetPlace: place,
      targetKind: route.targetKind,
      protocol: route.protocol,
      operation: pick(route.operations, random),
      startedAt,
      durationMs: work(),
      status: random() < (isBroken ? FAULT_ERROR_RATE : errorRate) ? "error" : "ok",
    };
    events.push(event);
    for (const next of nextRoutes(route.target)) {
      const child = call(next, startedAt + event.durationMs, event);
      if (next.protocol !== ASYNC_PROTOCOL) {
        event.durationMs += child.durationMs + work();
        event.status = child.status === "error" ? "error" : event.status;
      }
    }
    return event;
  }

  call(pick(entryRoutes(routes), random), now());
  return events;
}
