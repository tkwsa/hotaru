import type { Grouping } from "../../model/grouping.ts";
import { clearFilter } from "../../stores/graph-filter.ts";
import { selectGrouping, selectHasHosts, useGrouping } from "../../stores/grouping.ts";
import { useMessages } from "../../stores/locale.ts";

const GROUPINGS: readonly Grouping[] = ["service", "host"];

/** グラフのノードを、サービスとホストのどちらでまとめるかの切り替え。ホストの名前が届くまでは出さない */
export function GroupingSwitch() {
  const t = useMessages().places;
  const grouping = useGrouping(selectGrouping);
  const hasHosts = useGrouping(selectHasHosts);
  if (!hasHosts) {
    return null;
  }
  return (
    <fieldset className="segmented" aria-label={t.groupBy}>
      {GROUPINGS.map(function renderOption(option) {
        return (
          <button
            key={option}
            type="button"
            aria-pressed={option === grouping}
            onClick={function choose() {
              // 別のまとめ方のグラフには、絞り込みの対象が無い
              clearFilter();
              useGrouping.getState().setGrouping(option);
            }}
          >
            {t.grouping[option]}
          </button>
        );
      })}
    </fieldset>
  );
}
