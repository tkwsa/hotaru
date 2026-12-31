import type { CommunicationEvent } from "../model/communication-event.ts";
import { FailureWindow } from "../model/failure-window.ts";
import { IncidentDetector } from "../model/incident.ts";
import type { RecentFailures } from "../model/service-failures.ts";

const IS_SERVER = import.meta.env.MODE === "server";

/**
 * 失敗を数えるまでに待つ長さ。サーバーは failures.DefaultSettle と揃える。
 * デモは、1 リクエスト分の通信が 3 秒ほどで届ききる。
 */
export const SETTLE_SECONDS = IS_SERVER ? 15 : 5;

/**
 * デモの直近の失敗。サーバーにつなぐときは undefined。
 * 画面には間引いた通信しか届かないので、サーバーが全件から求めたものを使う。
 */
export const DEMO_FAILURES = IS_SERVER ? undefined : new FailureWindow(SETTLE_SECONDS);

export function recordDemoCall(event: CommunicationEvent): void {
  DEMO_FAILURES?.add(event, Date.now());
}

/** デモのシナリオを変えたら、前のシナリオの障害を引きずらないように忘れる */
export function forgetDemoFailures(): void {
  DEMO_FAILURES?.clear();
}

/** サーバーは 1 秒ごとに報告する。これより古ければ、接続が切れたことにまだ気づいていないだけかもしれない */
const REPORT_VALID_MS = 5000;
let reported: { failures: RecentFailures; at: number } | undefined;

/** サーバーが求めた直近の失敗を受け取る。接続が切れたら undefined を渡して忘れる */
export function reportFailures(failures: RecentFailures | undefined): void {
  reported = failures && { failures, at: Date.now() };
}

function readFailures(): RecentFailures | undefined {
  const now = Date.now();
  if (DEMO_FAILURES !== undefined) {
    return DEMO_FAILURES.read(now);
  }
  return reported !== undefined && now - reported.at < REPORT_VALID_MS
    ? reported.failures
    : undefined;
}

/** 今の通信から見つけた障害。過去を見ているあいだも、今の通信で判定を続ける */
export const INCIDENTS = new IncidentDetector(readFailures);
