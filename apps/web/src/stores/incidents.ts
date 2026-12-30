import type { CommunicationEvent } from "../model/communication-event.ts";
import { FailureWindow, type RecentFailures } from "../model/failure-window.ts";
import { IncidentDetector } from "../model/incident.ts";

/** デモは、1 リクエスト分の通信が 3 秒ほどで届ききる */
const DEMO_SETTLE_SECONDS = 5;

/**
 * デモの直近の失敗。サーバーにつなぐときは undefined。
 * 画面には間引いた通信しか届かないので、サーバーが全件から求めたものを使う。
 */
export const DEMO_FAILURES =
  import.meta.env.MODE === "server" ? undefined : new FailureWindow(DEMO_SETTLE_SECONDS);

export function recordDemoCall(event: CommunicationEvent): void {
  DEMO_FAILURES?.add(event, Date.now());
}

const NONE: RecentFailures = new Map();
let reported = NONE;

/** サーバーが求めた直近の失敗を受け取る。接続が切れたら undefined を渡して忘れる */
export function reportFailures(failures: RecentFailures | undefined): void {
  reported = failures ?? NONE;
}

function readFailures(): RecentFailures {
  return DEMO_FAILURES?.read(Date.now()) ?? reported;
}

/** 今の通信から見つけた障害。過去を見ているあいだも、今の通信で判定を続ける */
export const INCIDENTS = new IncidentDetector(readFailures);
