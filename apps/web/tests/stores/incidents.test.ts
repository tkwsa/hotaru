import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RecentFailures } from "../../src/model/service-failures.ts";

const FAILURES: RecentFailures = new Map([
  [
    "db",
    {
      failureCount: 10,
      estimated: true,
      callCount: 20,
      since: 0,
      traceId: "t",
      affected: [],
      edges: new Set<string>(),
      services: new Set<string>(),
    },
  ],
]);

describe("INCIDENTS with a server", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("MODE", "server");
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("does not go on showing an incident once the connection is lost", async () => {
    const { INCIDENTS, reportFailures } = await import("../../src/stores/incidents.ts");
    reportFailures(FAILURES);
    expect(INCIDENTS.check()).toMatchObject({ cause: "db", estimated: true });
    reportFailures(undefined);
    expect(INCIDENTS.check()).toBeUndefined();
    reportFailures(FAILURES);
    expect(INCIDENTS.check()?.cause).toBe("db");
  });

  it("does not trust an old report", async () => {
    const { INCIDENTS, reportFailures } = await import("../../src/stores/incidents.ts");
    reportFailures(FAILURES);
    vi.advanceTimersByTime(5000);
    expect(INCIDENTS.check()).toBeUndefined();
  });
});
