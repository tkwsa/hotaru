import type { FailureCount } from "../../model/failure-ranking.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";

const ROW_LIMIT = 10;

export type FailureRow = FailureCount & { key: string; name: string; note?: string };

/** 件数と失敗の割合の表。rows は失敗の割合が高い順に渡す */
export function FailureTable({ nameLabel, rows }: { nameLabel: string; rows: FailureRow[] }) {
  const t = useMessages().places;
  const locale = useLocale(selectLocale);
  const omitted = rows.length - ROW_LIMIT;
  return (
    <>
      <table className="place-table">
        <thead>
          <tr>
            <th scope="col">{nameLabel}</th>
            <th scope="col">{t.calls}</th>
            <th scope="col">{t.errors}</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, ROW_LIMIT).map(function renderRow({ key, name, note, count, errorCount }) {
            return (
              <tr key={key}>
                <th scope="row">
                  {name}
                  {note !== undefined && <span className="place-host">{note}</span>}
                </th>
                <td>{count.toLocaleString(locale)}</td>
                <td className={errorCount > 0 ? "detail-error" : undefined}>
                  {count === 0 ? "–" : `${((errorCount / count) * 100).toFixed(1)}%`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {omitted > 0 && <p className="detail-empty">{t.omitted(omitted)}</p>}
    </>
  );
}
