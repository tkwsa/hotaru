import type { Incident } from "../../model/incident.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { TRACES } from "../../stores/traces.ts";
import type { Inspector } from "../inspector/use-inspector.ts";

type IncidentBannerProps = {
  incident: Incident | undefined;
  inspector: Inspector;
  onDismiss: () => void;
};

/** 失敗が増えたときに出す知らせ。原因の疑いと影響範囲を示し、失敗したトレースへ案内する */
export function IncidentBanner({ incident, inspector, onDismiss }: IncidentBannerProps) {
  const t = useMessages().incident;
  const locale = useLocale(selectLocale);
  if (incident === undefined) {
    return null;
  }
  const { cause, failureCount, callCount, since, affected, traceId } = incident;

  function openFailedTrace(): void {
    // トレースから戻ったとき、原因のサービスの一覧に着くようにする
    inspector.select({ kind: "node", id: cause });
    // 流量が多いと、もう捨てられていることがある。そのときはサービスの詳細だけを出す
    const trace = TRACES.findById(traceId);
    if (trace !== undefined) {
      inspector.openTrace(trace);
    }
  }

  return (
    <section className="incident" aria-label={t.label}>
      {/* 件数は毎秒変わるので、読み上げるのは見出しだけにする */}
      <h2 role="alert">{t.title(cause)}</h2>
      <p>
        {t.summary(Math.round((failureCount / callCount) * 100), failureCount)}
        {" / "}
        <span className="incident-since">
          {t.since(new Date(since).toLocaleTimeString(locale))}
        </span>
      </p>
      {affected.length > 0 && <p>{t.affected(affected)}</p>}
      <div className="incident-actions">
        <button type="button" onClick={openFailedTrace}>
          {t.openTrace}
        </button>
        <button type="button" onClick={onDismiss}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
