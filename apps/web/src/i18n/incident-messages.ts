import { WINDOW_SECONDS } from "../model/failure-window.ts";

/** 障害の知らせの文言 */
export type IncidentMessages = {
  label: string;
  title: (cause: string) => string;
  summary: (percent: number, failures: number) => string;
  since: (clock: string) => string;
  affected: (services: readonly string[]) => string;
  openTrace: string;
  dismiss: string;
};

export const EN_INCIDENT: IncidentMessages = {
  label: "Possible incident",
  title(cause) {
    return `Possible incident: ${cause}`;
  },
  summary(percent, failures) {
    const unit = failures === 1 ? "call" : "calls";
    return `${percent}% failing in the last ${WINDOW_SECONDS} s (${failures.toLocaleString("en")} ${unit})`;
  },
  since(clock) {
    return `since ${clock}`;
  },
  affected(services) {
    return `Affected: ${services.join(", ")}`;
  },
  openTrace: "Open a failed trace",
  dismiss: "Dismiss",
};

export const JA_INCIDENT: IncidentMessages = {
  label: "障害の疑い",
  title(cause) {
    return `障害の疑い: ${cause}`;
  },
  summary(percent, failures) {
    return `直近 ${WINDOW_SECONDS} 秒の失敗 ${percent}%（${failures.toLocaleString("ja")} 件）`;
  },
  since(clock) {
    return `${clock} から`;
  },
  affected(services) {
    return `影響: ${services.join("、")}`;
  },
  openTrace: "失敗したトレースを見る",
  dismiss: "閉じる",
};
