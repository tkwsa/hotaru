import type { GraphFilter } from "../../model/graph-filter.ts";
import { hostLabel } from "../../model/grouping.ts";
import { clearFilter, selectFilter, useGraphFilter } from "../../stores/graph-filter.ts";
import { selectGrouping, useGrouping } from "../../stores/grouping.ts";
import { useMessages } from "../../stores/locale.ts";
import type { ShownPart } from "./use-graph-part.ts";

type FilterSwitchProps = {
  /** 選んでいるノード。無ければ、その周辺には絞れない */
  pickedId: string | undefined;
  shown: ShownPart | undefined;
  /** トレースを開いていて、グラフがそのトレースの強調になっているか */
  isPaused: boolean;
};

/** グラフの絞り込み。絞り込んでいるあいだは、全体ではないことと解除のしかたを出す */
export function FilterSwitch({ pickedId, shown, isPaused }: FilterSwitchProps) {
  const { filter: t, places } = useMessages();
  const filter = useGraphFilter(selectFilter);
  const isByService = useGrouping(selectGrouping) === "service";
  const center = filter.kind === "nearby" ? filter.center : pickedId;

  function describe(): string {
    if (filter.kind === "all") {
      return "";
    }
    if (isPaused) {
      return t.paused;
    }
    const count = shown === undefined ? t.waiting : t.shown(shown.shown, shown.total);
    if (filter.kind !== "nearby") {
      return count;
    }
    const name = isByService ? filter.center : hostLabel(filter.center, places.unknownHost);
    return `${t.around(name)} ${count}`;
  }

  function renderOption(option: GraphFilter["kind"], next: GraphFilter | undefined) {
    return (
      <button
        type="button"
        aria-pressed={option === filter.kind}
        disabled={next === undefined}
        title={next === undefined ? t.pickFirst : undefined}
        onClick={function choose() {
          if (next !== undefined) {
            useGraphFilter.getState().setFilter(next);
          }
        }}
      >
        {t.options[option]}
      </button>
    );
  }

  return (
    <div className="graph-filter">
      <fieldset className="segmented" aria-label={t.label}>
        {renderOption("all", { kind: "all" })}
        {isByService && renderOption("failing", { kind: "failing" })}
        {renderOption("nearby", center === undefined ? undefined : { kind: "nearby", center })}
      </fieldset>
      <p role="status">{describe()}</p>
      {filter.kind !== "all" && (
        <button type="button" className="filter-clear" onClick={clearFilter}>
          {t.clear}
        </button>
      )}
    </div>
  );
}
