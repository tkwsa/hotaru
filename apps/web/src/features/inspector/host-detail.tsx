import { useMemo } from "react";
import { UNKNOWN_HOST } from "../../model/grouping.ts";
import { servicesOn } from "../../model/host-stats.ts";
import { selectEdges, useCommunicationStats } from "../../stores/communication-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import { type FailureRow, FailureTable } from "./failure-table.tsx";
import { useTotalLabel } from "./use-periods.ts";

/** ホストで動いているサービスごとの、受けた件数と失敗の割合 */
export function HostDetail({ host }: { host: string }) {
  const t = useMessages();
  const period = useTotalLabel();
  const edges = useCommunicationStats(selectEdges);
  const rows = useMemo(
    function listServices() {
      return servicesOn(edges.values(), host).map(function toRow(stats): FailureRow {
        return { ...stats, key: stats.service, name: stats.service };
      });
    },
    [edges, host],
  );
  return (
    <>
      {host === UNKNOWN_HOST && <p className="detail-note">{t.places.unknownHostNote}</p>}
      <section>
        <h3>
          {t.detail.incoming} / {period}
        </h3>
        {rows.length === 0 ? (
          <p className="detail-empty">{t.detail.noTraffic}</p>
        ) : (
          <FailureTable nameLabel={t.places.services} rows={rows} />
        )}
      </section>
    </>
  );
}
