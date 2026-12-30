import type { CommunicationEvent } from "./communication-event.ts";
import type { TraceTimeline } from "./trace-timeline.ts";

/** トレースの最初から最後までを、この時間に伸ばすか縮めて再生する */
export const REPLAY_SPAN_MS = 5000;
/**
 * 光の玉が飛ぶ時間の範囲。短い通信も目で追えるようにし、長い通信は早めに相手へ着かせる。
 * 所要時間のとおりに飛ばすと、呼び出し元の玉が着く前にその先の通信が始まり、順番が分からなくなる。
 */
export const MIN_FLIGHT_MS = 400;
export const MAX_FLIGHT_MS = 900;

/** 再生する通信 1 件。startMs は再生を始めてから光の玉を飛ばすまで、flightMs は飛ぶ時間 */
export type ReplayStep = { event: CommunicationEvent; startMs: number; flightMs: number };

/** 1 回の再生。グラフと横棒が同じ時計で動くよう、始めた時刻を持つ */
export type Replay = {
  timeline: TraceTimeline;
  steps: readonly ReplayStep[];
  /** 横棒の右端まで進み、最後の光の玉も着くまでの時間 */
  durationMs: number;
  /** performance.now() の値 */
  startedAt: number;
};

/** 開始の間隔の比を保ったまま、全体を REPLAY_SPAN_MS に合わせる */
export function createReplay(timeline: TraceTimeline, startedAt: number): Replay {
  // 1 ms 未満のトレースは 1 ms とみなす。横棒の縮尺（call-row.tsx）と同じ
  const scale = REPLAY_SPAN_MS / Math.max(timeline.durationMs, 1);
  const steps: ReplayStep[] = [];
  let durationMs = REPLAY_SPAN_MS;
  for (const event of timeline.events) {
    const startMs = (event.startedAt - timeline.startedAt) * scale;
    const flightMs = Math.min(MAX_FLIGHT_MS, Math.max(MIN_FLIGHT_MS, event.durationMs * scale));
    steps.push({ event, startMs, flightMs });
    durationMs = Math.max(durationMs, startMs + flightMs);
  }
  return { timeline, steps, durationMs, startedAt };
}

/**
 * previousMs より後、nowMs までに始まった通信。非表示タブから戻ったときのように間が空いても、
 * すでに着いているはずのものは含めない。
 */
export function stepsStartedBetween(
  replay: Replay,
  previousMs: number,
  nowMs: number,
): ReplayStep[] {
  return replay.steps.filter(function isStarting({ startMs, flightMs }) {
    return previousMs < startMs && startMs <= nowMs && nowMs < startMs + flightMs;
  });
}
