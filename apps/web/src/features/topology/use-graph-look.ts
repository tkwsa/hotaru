import { useMemo } from "react";
import { FLOW_LOOK, type GraphLook } from "../../model/graph-look.ts";
import { type Grouping, UNKNOWN_HOST } from "../../model/grouping.ts";
import { useMessages } from "../../stores/locale.ts";

/** ホストは互いに呼び合うので円形に並べ、名前の分からない相手は 1 台のホストに見えない表示にする */
export function useGraphLook(grouping: Grouping): GraphLook {
  const label = useMessages().places.unknownHost;
  return useMemo(
    function chooseLook(): GraphLook {
      return grouping === "service"
        ? FLOW_LOOK
        : { arrangement: "circle", unnamed: { id: UNKNOWN_HOST, label } };
    },
    [grouping, label],
  );
}
