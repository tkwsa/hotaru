import type { FindTraceEvents } from "../../model/history.ts";
import type { Incident } from "../../model/incident.ts";
import type { Trace } from "../../model/trace.ts";
import { SETTLE_SECONDS } from "../../stores/incidents.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { useTraceSearch } from "../traces/use-trace-search.ts";

type IncidentBannerProps = {
  incident: Incident;
  findInHistory: FindTraceEvents;
  inspector: Inspector;
  onDismiss: () => void;
};

/** 失敗が増えたときに出す知らせ。原因の疑いと影響範囲を示し、失敗したトレースへ案内する */
export function IncidentBanner({
  incident,
  findInHistory,
  inspector,
  onDismiss,
}: IncidentBannerProps) {
  const { incident: t, traces } = useMessages();
  const locale = useLocale(selectLocale);
  const { cause, failureCount, estimated, callCount, since, affected, traceId } = incident;
  const { status, search } = useTraceSearch(findInHistory, inspector, openUnderCause);
  const statusText = {
    idle: "",
    searching: traces.searching,
    missing: traces.notInHistory,
    failed: traces.searchFailed,
  }[status];

  /** トレースから戻ったとき、原因のサービスの一覧に着くようにする */
  function openUnderCause(trace: Trace): void {
    inspector.select({ kind: "node", id: cause });
    inspector.openTrace(trace);
  }

  return (
    <section className="incident" aria-label={t.label}>
      {/* 件数は毎秒変わるので、読み上げるのは見出しだけにする */}
      <div role="alert">
        <h2>{t.title(cause)}</h2>
      </div>
      <p>
        {t.summary(failureCount, callCount, estimated)}
        {" / "}
        <span className="incident-since">
          {t.since(new Date(since).toLocaleTimeString(locale))}
        </span>
      </p>
      {affected.length > 0 && <p>{t.affected(affected)}</p>}
      <p className="incident-basis">{t.basis(SETTLE_SECONDS)}</p>
      {estimated && <p className="incident-basis">{t.estimated}</p>}
      <div className="incident-actions">
        <button type="button" onClick={search.bind(undefined, traceId)}>
          {t.openTrace}
        </button>
        <button type="button" onClick={onDismiss}>
          {t.dismiss}
        </button>
        <span role="status">{statusText}</span>
      </div>
    </section>
  );
}
