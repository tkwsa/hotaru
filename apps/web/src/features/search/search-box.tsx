import { useState } from "react";
import type { FindTraceEvents } from "../../model/history.ts";
import { matchNames } from "../../model/match-names.ts";
import { selectGrouping, useGrouping } from "../../stores/grouping.ts";
import { knownTopology } from "../../stores/known-topology.ts";
import { useMessages } from "../../stores/locale.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { useTraceSearch } from "../traces/use-trace-search.ts";

type SearchBoxProps = {
  findInHistory: FindTraceEvents;
  inspector: Inspector;
  onFind: (nodeId: string) => void;
};

function nodeId({ id }: { id: string }): string {
  return id;
}

/** グラフのノードを名前で、トレースを ID で探して開く。名前が合うあいだは、名前を優先する */
export function SearchBox({ findInHistory, inspector, onFind }: SearchBoxProps) {
  const t = useMessages();
  const grouping = useGrouping(selectGrouping);
  const [query, setQuery] = useState("");
  const { status, search, cancel } = useTraceSearch(findInHistory, inspector, inspector.openTrace);
  const names = query === "" ? [] : matchNames(knownTopology(grouping).nodes.map(nodeId), query);
  const statusText = {
    idle: "",
    searching: t.traces.searching,
    missing: t.traces.notInHistory,
    failed: t.traces.searchFailed,
  }[status];

  function find(name: string): void {
    setQuery("");
    onFind(name);
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const [best] = names;
    if (best === undefined) {
      void search(query);
    } else {
      find(best);
    }
  }

  return (
    <form className="search" onSubmit={submit}>
      <input
        type="search"
        value={query}
        placeholder={t.traces.search[grouping]}
        aria-label={t.traces.search[grouping]}
        autoComplete="off"
        spellCheck={false}
        onChange={function changeQuery(event) {
          setQuery(event.target.value);
          cancel();
        }}
      />
      {names.length > 0 && (
        <ul className="search-results">
          {names.map(function renderName(name) {
            return (
              <li key={name}>
                <button
                  type="button"
                  onClick={function choose() {
                    find(name);
                  }}
                >
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p role="status">{statusText}</p>
    </form>
  );
}
