import type { PlaceStats } from "../../model/place-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import { type FailureRow, FailureTable } from "./failure-table.tsx";
import { useTotalLabel } from "./use-periods.ts";

/** 動いている場所ごとの、受けた件数と失敗の割合。1 台だけの不調を見つけるために使う */
export function PlaceTable({ places }: { places: readonly PlaceStats[] }) {
  const t = useMessages().places;
  const period = useTotalLabel();
  if (places.length === 0) {
    return null;
  }
  const rows = places.map(function toRow({ place, count, errorCount }): FailureRow {
    const { instance, host } = place ?? {};
    return {
      key: `${instance}/${host}`,
      name: instance ?? host ?? t.unknown,
      note: instance === undefined ? undefined : host,
      count,
      errorCount,
    };
  });
  return (
    <section>
      <h3>
        {t.title} / {period}
      </h3>
      <FailureTable nameLabel={t.name} rows={rows} />
    </section>
  );
}
