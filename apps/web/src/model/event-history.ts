import type { CommunicationEvent } from "./communication-event.ts";
import { countBuckets } from "./count-buckets.ts";
import { createDummyLogs } from "./dummy-logs.ts";
import type { History } from "./history.ts";
import { listTraces } from "./list-traces.ts";
import { normalizeTraceId } from "./trace.ts";

/** ふつうのデモ（毎秒 10 件ほど）で約 1 時間分 */
const DEFAULT_CAPACITY = 36_000;
/** 記録が短いうちの帯の長さ。長くすると、まだ何も記録していない時間が帯の大半を占める */
const MIN_SPAN_MS = 15_000;
/**
 * 1 リクエスト分の通信は少しずつ届く。始まった時刻からこれだけ経てば、届ききっている。
 * 毎秒 4 件以上流れるのが前提で、?rate= でそれより遅くすると足りない。
 */
const SETTLE_MS = 3000;

function compareStart(a: CommunicationEvent, b: CommunicationEvent): number {
  return a.startedAt - b.startedAt;
}

/**
 * ブラウザの中で記録する履歴。サーバーの無いデモで使う。
 * 上限を超えたら、届いた順に古いものから上書きする。
 */
export function createEventHistory(capacity = DEFAULT_CAPACITY, now: () => number = Date.now) {
  const events: CommunicationEvent[] = [];
  /** 上限に達したあとの、いちばん古い通信の位置 */
  let oldest = 0;
  let droppedCount = 0;
  let lastRecordedAt = 0;
  const createdAt = now();

  function recordedFrom(): number {
    return droppedCount > 0 ? (events[oldest]?.startedAt ?? now()) : createdAt;
  }

  return {
    record(event) {
      lastRecordedAt = now();
      if (events.length < capacity) {
        events.push(event);
        return;
      }
      droppedCount += 1;
      events[oldest] = event;
      oldest = (oldest + 1) % capacity;
    },

    async findTraceEvents(id) {
      return events
        .filter(function isInTrace(event) {
          return normalizeTraceId(event.traceId) === id;
        })
        .sort(compareStart);
    },

    async fetchTraces(filter, limit) {
      const found = listTraces(events, filter, now());
      return {
        enabled: true,
        traces: found.slice(0, limit),
        hasMore: found.length > limit,
        recordedFrom: recordedFrom(),
      };
    },

    async fetchTimeline() {
      const to = now();
      const from = Math.min(to - MIN_SPAN_MS, events[oldest]?.startedAt ?? to);
      return {
        from,
        to,
        settledTo: to - SETTLE_MS,
        recordedFrom: recordedFrom(),
        dropped: droppedCount > 0,
        count: events.length,
        capacity,
        droppedCount,
        lastRecordedAt,
        buckets: countBuckets(events, from, to),
      };
    },

    async fetchEvents(from, to) {
      // まだ届ききっていない時刻は渡さない。渡すと、後から届いた通信が再生から抜ける
      const end = Math.max(from, Math.min(to, now() - SETTLE_MS));
      const found = events
        .filter(function isInWindow({ startedAt }) {
          return startedAt >= from && startedAt < end;
        })
        .sort(compareStart);
      return { events: found, to: end };
    },

    async fetchLogs(query) {
      // 呼び出し先の通信が届ききる前に作ると、失敗の原因が後から変わる
      return createDummyLogs(events, query, now() - SETTLE_MS);
    },
  } satisfies History;
}
