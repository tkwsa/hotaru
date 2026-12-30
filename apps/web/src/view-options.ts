import { type DemoScenario, toDemoScenario } from "./model/demo-scenario.ts";

/** 一定流量デモの上限（件/秒）。これを超える指定は上限に丸める */
export const MAX_DEMO_EVENTS_PER_SECOND = 5000;

/** URL のクエリで切り替える表示・計測用の指定 */
export type ViewOptions = {
  /** `?stats`: フレームレートと光の玉の数を表示する */
  showStats: boolean;
  /** `?rate=200`: デモを一定流量（件/秒）で流す。不正な値は無視する */
  demoEventsPerSecond: number | undefined;
  /** `?scenario=database`: デモを始めるシナリオ。不正な値は無視する */
  demoScenario: DemoScenario;
};

export function parseViewOptions(search: string): ViewOptions {
  const params = new URLSearchParams(search);
  return {
    showStats: params.has("stats"),
    demoEventsPerSecond: parseRate(params.get("rate")),
    demoScenario: toDemoScenario(params.get("scenario")),
  };
}

function parseRate(value: string | null): number | undefined {
  if (value === null) {
    return undefined;
  }
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate <= 0) {
    return undefined;
  }
  return Math.min(rate, MAX_DEMO_EVENTS_PER_SECOND);
}
