import { useMemo, useState } from "react";
import type { FetchLogs, LogRecord } from "../../model/log-record.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import { LogRow } from "./log-row.tsx";
import { useLogs } from "./use-logs.ts";

type LogListProps = { fetchLogs: FetchLogs };

/** サービスの最近のログを、新しい順に出す。読めるのは今のログだけなので、過去を見ているあいだは出さない */
export function ServiceLogs({ fetchLogs, service }: LogListProps & { service: string }) {
  const t = useMessages();
  const query = useMemo(
    function createQuery() {
      return { service };
    },
    [service],
  );
  const [isHovered, setIsHovered] = useState(false);
  const { result, hasFailed } = useLogs(fetchLogs, query, isHovered);
  const isPast = useCommunicationStats(selectIsPast);
  if (isPast || result?.enabled === false || (result === undefined && !hasFailed)) {
    return null;
  }
  return (
    <section>
      <h3>{t.logs.recent}</h3>
      {hasFailed && !isHovered && <p className="detail-empty">{t.logs.failed}</p>}
      <LogRows logs={result?.logs} showsService={false} onHover={setIsHovered} />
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
  const [isHovered, setIsHovered] = useState(false);
  const { result, hasFailed } = useLogs(fetchLogs, query, isHovered);
  if (result?.enabled === false || (result === undefined && !hasFailed)) {
    return null;
  }
  return (
    <section>
      <h3>{t.logs.ofTrace}</h3>
      {hasFailed && !isHovered && <p className="detail-empty">{t.logs.failed}</p>}
      {result?.truncated && <p className="detail-empty">{t.logs.truncated}</p>}
      <LogRows logs={result?.logs.toReversed()} showsService onHover={setIsHovered} />
    </section>
  );
}

type LogRowsProps = {
  logs: readonly LogRecord[] | undefined;
  showsService: boolean;
  /** 押そうとした行が動かないよう、ポインターがあるあいだは更新を止める */
  onHover: (isHovered: boolean) => void;
};

function LogRows({ logs, showsService, onHover }: LogRowsProps) {
  const t = useMessages();
  if (logs === undefined) {
    return null;
  }
  if (logs.length === 0) {
    return <p className="detail-empty">{t.logs.empty}</p>;
  }
  return (
    <ul
      className="log-list"
      onPointerEnter={onHover.bind(undefined, true)}
      onPointerLeave={onHover.bind(undefined, false)}
    >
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
