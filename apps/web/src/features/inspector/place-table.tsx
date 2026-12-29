import type { PlaceStats } from "../../model/place-stats.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";

const ROW_LIMIT = 10;

/** 動いている場所ごとの、受けた件数と失敗の割合。1 台だけの不調を見つけるために使う */
export function PlaceTable({ places }: { places: readonly PlaceStats[] }) {
  const t = useMessages().places;
  const locale = useLocale(selectLocale);
  if (places.length === 0) {
    return null;
  }
  const omitted = places.length - ROW_LIMIT;
  return (
    <section>
      <h3>{t.title}</h3>
      <table className="place-table">
        <thead>
          <tr>
            <th scope="col">{t.name}</th>
            <th scope="col">{t.calls}</th>
            <th scope="col">{t.errors}</th>
          </tr>
        </thead>
        <tbody>
          {places.slice(0, ROW_LIMIT).map(function renderPlace({ place, count, errorCount }) {
            const { instance, host } = place ?? {};
            return (
              <tr key={`${instance}/${host}`}>
                <th scope="row">
                  {instance ?? host ?? t.unknown}
                  {instance !== undefined && host !== undefined && (
                    <span className="place-host">{host}</span>
                  )}
                </th>
                <td>{count.toLocaleString(locale)}</td>
                <td className={errorCount > 0 ? "detail-error" : undefined}>
                  {((errorCount / count) * 100).toFixed(1)}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {omitted > 0 && <p className="detail-empty">{t.omitted(omitted)}</p>}
    </section>
  );
}
