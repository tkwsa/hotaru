import { describe, expect, it } from "vitest";
import failureCases from "../../../../schemas/fixtures/failure-cases.json?raw";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { FailureWindow } from "../../src/model/failure-window.ts";
import type { ServiceFailures } from "../../src/model/service-failures.ts";
import { edgeKey, type TopologyEdge } from "../../src/model/topology.ts";

type ExpectedFailures = {
  service: string;
  failureCount: number;
  estimated: boolean;
  callCount: number;
  since: number;
  traceId: string;
  affected: string[];
  routes: TopologyEdge[];
};
type FailureCases = {
  settleSeconds: number;
  readAt: number;
  cases: {
    name: string;
    calls: (Omit<CommunicationEvent, "id"> & { at: number })[];
    expected: ExpectedFailures[];
  }[];
};
const SHARED: FailureCases = JSON.parse(failureCases);

// Go 側のテストも同じものを読み、サーバーとデモで判定がずれないようにしている
describe("FailureWindow", () => {
  it.each(SHARED.cases)("$name", ({ calls, expected }) => {
    const window = new FailureWindow(SHARED.settleSeconds);
    calls.forEach(({ at, ...call }, i) => {
      window.add({ ...call, id: `e${i}` }, at * 1000);
    });
    const wanted = expected.map(({ service, routes, ...rest }): [string, ServiceFailures] => [
      service,
      {
        ...rest,
        edges: new Set(routes.map(({ source, target }) => edgeKey(source, target))),
        services: new Set(routes.flatMap(({ source, target }) => [source, target])),
      },
    ]);
    expect(window.read(SHARED.readAt * 1000)).toEqual(new Map(wanted));
  });
});
