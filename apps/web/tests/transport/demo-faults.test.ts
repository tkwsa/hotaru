import { describe, expect, it } from "vitest";
import { faultyServiceAt, troubleAt } from "../../src/transport/demo-faults.ts";
import { DEMO_ROUTES } from "../../src/transport/demo-topology.ts";

describe("faultyServiceAt", () => {
  it("breaks one known service at a time, with healthy time between", () => {
    const seen: (string | undefined)[] = [];
    for (let elapsed = 0; elapsed < 540_000; elapsed += 1000) {
      const service = faultyServiceAt(elapsed);
      if (seen.length === 0 || seen.at(-1) !== service) seen.push(service);
    }
    const [a, b, c] = seen.filter((service) => service !== undefined);
    expect(seen).toEqual([undefined, a, undefined, b, undefined, c, undefined]);
    const targets = DEMO_ROUTES.map((route) => route.target);
    expect(targets).toEqual(expect.arrayContaining([a, b, c]));
  });
});

describe("troubleAt", () => {
  it("keeps the chosen trouble going from the start", () => {
    for (const elapsed of [0, 60_000, 600_000]) {
      expect(troubleAt("normal", elapsed)).toBeUndefined();
      expect(troubleAt("database", elapsed)).toEqual({ service: "postgres", kind: "failing" });
      expect(troubleAt("slow-payment", elapsed)).toEqual({
        service: "payment-service",
        kind: "slow",
      });
    }
  });

  it("takes turns when automatic", () => {
    expect(troubleAt("auto", 0)).toBeUndefined();
    expect(troubleAt("auto", 60_000)).toEqual({ service: "payment-service", kind: "failing" });
  });
});
