import { useMemo, useState } from "react";
import type { FetchLogs, LogRecord } from "../../model/log-record.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { useHeld } from "../traces/use-held.ts";
import { useLogs } from "./use-logs.ts";

const SERVICE_LIMIT = 20;

type LogListProps = { fetchLogs: FetchLogs };

/** サービスの最近のログを、新しい順に出す */
export function ServiceLogs({ fetchLogs, service }: LogListProps & { service: string }) {
  const t = useMessages();
  const query = useMemo(
    function createQuery() {
      return { service };
    },
    [service],
  );
  const { isHeld, handlers } = useHeld();
  const { result, hasFailed } = useLogs(fetchLogs, query, isHeld);
  if (result?.enabled === false) {
    return null;
  }
  return (
    <section {...handlers}>
      <h3>{t.logs.recent}</h3>
      {hasFailed && <p className="detail-empty">{t.logs.failed}</p>}
      <LogRows logs={result?.logs.slice(0, SERVICE_LIMIT)} showsService={false} />
    </section>
  );
}

/** トレースのあいだに書かれたログを、起きた順に出す */
export function TraceLogs({ fetchLogs, traceId }: LogListProps & { traceId: string }) {
  const t = useMessages();
  const query = useMemo(
    function createQuery() {
      return { traceId };
    },
    [traceId],
  );
  const { isHeld, handlers } = useHeld();
  const { result, hasFailed } = useLogs(fetchLogs, query, isHeld);
  if (result?.enabled === false) {
    return null;
  }
  return (
    <section {...handlers}>
      <h3>{t.logs.ofTrace}</h3>
      {hasFailed && <p className="detail-empty">{t.logs.failed}</p>}
      <LogRows logs={result?.logs.toReversed()} showsService />
    </section>
  );
}

type LogRowsProps = { logs: readonly LogRecord[] | undefined; showsService: boolean };

function LogRows({ logs, showsService }: LogRowsProps) {
  const t = useMessages();
  if (logs === undefined) {
    return null;
  }
  if (logs.length === 0) {
    return <p className="detail-empty">{t.logs.empty}</p>;
  }
  return (
    <ul className="log-list">
      {logs.map(function renderLog(log) {
        return (
          <li key={log.id}>
            <LogRow log={log} showsService={showsService} />
          </li>
        );
      })}
    </ul>
  );
}

/** 長いログは数行で切り、押すと全部出す */
function LogRow({ log, showsService }: { log: LogRecord; showsService: boolean }) {
  const locale = useLocale(selectLocale);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <button
      type="button"
      className="log-row"
      aria-expanded={isOpen}
      onClick={setIsOpen.bind(undefined, !isOpen)}
    >
      <span className="log-meta">
        {new Date(log.time).toLocaleTimeString(locale)}{" "}
        <span className={`log-${log.severity}`}>{log.severity.toUpperCase()}</span>
        {showsService && ` ${log.service}`}
      </span>
      <span className="log-body">{log.body}</span>
    </button>
  );
}
