import { IncidentDetector } from "../model/incident.ts";

/**
 * 呼び出し先が記録を送らない通信は、サーバーが相手を 10 秒待ってから届く
 * （apps/server/internal/receiver/assembler.go の DefaultPairTimeout）。それに余裕を足した長さ。
 */
const SERVER_SETTLE_SECONDS = 15;
/** デモは、1 リクエスト分の通信が 3 秒ほどで届ききる */
const DEMO_SETTLE_SECONDS = 5;

/** 今の通信から見つけた障害。過去を見ているあいだも、今の通信で判定を続ける */
export const INCIDENTS = new IncidentDetector(
  import.meta.env.MODE === "server" ? SERVER_SETTLE_SECONDS : DEMO_SETTLE_SECONDS,
);
