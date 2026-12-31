import { WINDOW_SECONDS } from "../model/failure-window.ts";

/** 障害の知らせの文言 */
export type IncidentMessages = {
  label: string;
  title: (cause: string) => string;
  /** failures は、このサービスから始まった失敗だけ。呼び出し先の失敗の巻き添えは含まない。estimated なら見積もり */
  summary: (failures: number, calls: number, estimated: boolean) => string;
  since: (clock: string) => string;
  affected: (services: readonly string[]) => string;
  /** 原因の候補にした根拠と、判定が遅れる秒数 */
  basis: (delaySeconds: number) => string;
  /** 件数が見積もりのときに添える */
  estimated: string;
  openTrace: string;
  dismiss: string;
};

function toPercent(failures: number, calls: number): number {
  return Math.round((failures / calls) * 100);
}

export const EN_INCIDENT: IncidentMessages = {
  label: "Possible incident",
  title(cause) {
    return `Possible incident: ${cause}`;
  },
  summary(failures, calls, estimated) {
    const about = estimated ? "About " : "";
    const counts = `${about}${failures.toLocaleString("en")} of ${calls.toLocaleString("en")} calls`;
    return `${counts} failed here first in ${WINDOW_SECONDS} s (${about.toLowerCase()}${toPercent(failures, calls)}%)`;
  },
  since(clock) {
    return `since ${clock}`;
  },
  affected(services) {
    return `Affected: ${services.join(", ")}`;
  },
  basis(delaySeconds) {
    return `Likely cause: no failures behind these / as of ${delaySeconds} s ago`;
  },
  estimated: "Too many calls to keep: the number of failures is estimated from a sample",
  openTrace: "Open a failed trace",
  dismiss: "Dismiss",
};

export const JA_INCIDENT: IncidentMessages = {
  label: "障害の疑い",
  title(cause) {
    return `障害の疑い: ${cause}`;
  },
  summary(failures, calls, estimated) {
    const about = estimated ? "約 " : "";
    const counts = `${calls.toLocaleString("ja")} 件中 ${about}${failures.toLocaleString("ja")} 件`;
    return `${WINDOW_SECONDS} 秒間に ${counts}がここから失敗（${about}${toPercent(failures, calls)}%）`;
  },
  since(clock) {
    return `${clock} から`;
  },
  affected(services) {
    return `影響: ${services.join("、")}`;
  },
  basis(delaySeconds) {
    return `根拠: この失敗の先に失敗の記録なし / ${delaySeconds} 秒前時点`;
  },
  estimated: "通信が多いため、失敗の件数は一部のトレースからの推定",
  openTrace: "失敗したトレースを見る",
  dismiss: "閉じる",
};
