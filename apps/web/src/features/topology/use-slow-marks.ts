import { useEffect } from "react";
import type { TopologyRenderer } from "../../engine/renderer.ts";
import type { Grouping } from "../../model/grouping.ts";
import { NO_SLOW_ROUTES } from "../../model/slow-routes.ts";
import { useSlowRoutes } from "../../stores/slow-routes.ts";

/** 普段より遅い経路をグラフに示す。サービスごとに求めるので、ホストごとのグラフには重ねない */
export function useSlowMarks(renderer: TopologyRenderer | undefined, grouping: Grouping): void {
  const routes = useSlowRoutes();
  const slow = grouping === "service" ? routes : NO_SLOW_ROUTES;
  useEffect(
    function applySlow() {
      renderer?.setSlow(slow);
    },
    [renderer, slow],
  );
}
