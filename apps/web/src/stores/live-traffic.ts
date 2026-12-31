import { create } from "zustand";
import type { SourceStatus } from "../model/communication-source.ts";
import type { TrafficReport } from "../model/traffic-report.ts";
import { useCommunicationStats } from "./communication-stats.ts";
import { measureGap, noteReport } from "./connection-gap.ts";
import { recordRoutes } from "./grouping.ts";
import { reportFailures } from "./incidents.ts";
import { forgetRecent, recordRecent } from "./recent-traffic.ts";
import { recordHistory } from "./traffic-history.ts";

/** 間引かれているかを見る、直近の報告の数。サーバーは 1 秒ごとに報告する */
const RECENT_REPORTS = 10;

type DrawingState = {
  /** 直近の報告。間引きはまとまって届いたときだけ起きるので、1 回ごとに見ると表示が点滅する */
  reports: readonly TrafficReport[];
};

export const useDrawing = create<DrawingState>()(function initDrawing() {
  return { reports: [] };
});

/** 接続が切れたら、直近の報告から分かったことは忘れる */
export function followConnection(status: SourceStatus): void {
  measureGap(status);
  if (status === "reconnecting") {
    useDrawing.setState({ reports: [] });
    reportFailures(undefined);
    forgetRecent();
  }
}

/** 今の通信を、集計と経路に足す */
export function recordLiveTraffic(report: TrafficReport): void {
  noteReport();
  useCommunicationStats.getState().record(report.routes);
  recordRecent(report.routes);
  recordHistory(report.routes);
  report.routes.forEach(recordRoutes);
  reportFailures(report.failures);
  const { reports } = useDrawing.getState();
  if (report.heldBack > 0 || reports.length > 0) {
    const recent = [...reports, report].slice(-RECENT_REPORTS);
    useDrawing.setState({ reports: recent.some(isHeldBack) ? recent : [] });
  }
}

function isHeldBack({ heldBack }: TrafficReport): boolean {
  return heldBack > 0;
}

/** 直近の通信のうち、光の玉で描いている割合。すべて描いていれば undefined */
export function selectDrawnPercent({ reports }: DrawingState): number | undefined {
  if (reports.length === 0) {
    return undefined;
  }
  let calls = 0;
  let heldBack = 0;
  for (const report of reports) {
    calls += report.calls;
    heldBack += report.heldBack;
  }
  // 少しでも間引いていれば 100% とは出さない
  return Math.min(99, Math.max(0, Math.round((1 - heldBack / Math.max(calls, heldBack)) * 100)));
}
