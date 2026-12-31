import type { SourceStatus } from "../model/communication-source.ts";
import type { Grouping } from "../model/grouping.ts";
import type { DemoMessages } from "./demo-messages.ts";
import type { FilterMessages } from "./filter-messages.ts";
import type { IncidentMessages } from "./incident-messages.ts";
import type { KindMessages } from "./kind-messages.ts";
import type { LogMessages } from "./log-messages.ts";
import { EN_MESSAGES } from "./messages-en.ts";
import { JA_MESSAGES } from "./messages-ja.ts";
import type { PlaceMessages } from "./place-messages.ts";
import type { SlowMessages } from "./slow-messages.ts";
import type { TimeBarMessages } from "./time-bar-messages.ts";
import type { TraceListMessages } from "./trace-list-messages.ts";
import type { TrafficMessages } from "./traffic-messages.ts";
import type { TrendMessages } from "./trend-messages.ts";

/** UI の表示言語。既定は英語 */
export type Locale = "en" | "ja";

export const DEFAULT_LOCALE: Locale = "en";

/** 切り替えに出す言語名。どの言語で表示中でも、その言語自身の名前で出す */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ja: "日本語" };

export function isLocale(value: string | null): value is Locale {
  // 対応言語は LOCALE_NAMES のキーだけで決める。言語を足すときに書き換える場所を増やさない
  return value !== null && Object.hasOwn(LOCALE_NAMES, value);
}

/**
 * 画面に出る文言。言語ごとに 1 つずつ持ち、型で同じ形を強制するので、片方だけに文言を足すと typecheck で落ちる。
 * 件数を含む文言は数値で受け取り、その言語の書式と単数・複数で組み立てる。
 */
export type Messages = {
  sourceStatus: Record<SourceStatus, string>;
  /** 通信が多く、光の玉を間引いているとき */
  drawnPart: (percent: number) => string;
  hint: string;
  /** 指で操作する画面での hint */
  touchHint: string;
  languageSwitch: string;
  canvas: {
    /** 最初の配置が決まるまで */
    arranging: string;
    /** 配置に失敗した */
    failed: string;
    initError: (message: string) => string;
    renderStats: (fps: number, particles: number) => string;
    fitToView: string;
  };
  detail: {
    label: string;
    close: string;
    incoming: string;
    outgoing: string;
    callers: string;
    callees: string;
    noTraffic: string;
    protocol: string;
    lastOperation: string;
    errorCount: (count: number) => string;
  };
  demo: DemoMessages;
  filter: FilterMessages;
  incident: IncidentMessages;
  logs: LogMessages;
  places: PlaceMessages;
  kinds: KindMessages;
  slow: SlowMessages;
  timeBar: TimeBarMessages;
  traffic: TrafficMessages;
  trends: TrendMessages;
  traces: {
    label: string;
    list: TraceListMessages;
    empty: string;
    back: string;
    failed: string;
    replay: string;
    stopReplay: string;
    /** 実際の所要時間とは違う長さで再生していることを示す */
    replaying: (seconds: number) => string;
    /** 名前と ID の検索欄。名前は、グラフに出ているものから探す */
    search: Record<Grouping, string>;
    /** 名前が合わず、ID を履歴まで探しても無かった */
    notInHistory: string;
    searching: string;
    searchFailed: string;
    callCount: (count: number) => string;
    /** 件数を数えきれなかったとき、件数の文に付ける */
    atLeast: (calls: string) => string;
    omitted: (count: number) => string;
    /** 開いたトレースを履歴で補った結果 */
    backfill: { loading: string; merged: string; partial: string; failed: string };
  };
};

export const MESSAGES: Record<Locale, Messages> = { en: EN_MESSAGES, ja: JA_MESSAGES };
