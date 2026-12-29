import { compareFailures, type FailureCount } from "./failure-ranking.ts";
import { hostOf } from "./grouping.ts";
import type { EdgeStats } from "./traffic-stats.ts";

export type HostedService = FailureCount & { service: string };

/** ホストで動いているサービスごとの、受けた通信の集計。失敗の割合が高い順 */
export function servicesOn(edges: Iterable<EdgeStats>, host: string): HostedService[] {
  const services = new Map<string, HostedService>();
  for (const { target, places } of edges) {
    for (const { place, count, errorCount } of places.values()) {
      if (hostOf(place) !== host) {
        continue;
      }
      const current = services.get(target);
      services.set(target, {
        service: target,
        count: count + (current?.count ?? 0),
        errorCount: errorCount + (current?.errorCount ?? 0),
      });
    }
  }
  return [...services].sort(compareFailures).map(function statsOf([, stats]) {
    return stats;
  });
}
