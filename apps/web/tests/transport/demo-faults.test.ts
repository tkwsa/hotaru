import { describe, expect, it } from "vitest";
import { faultyServiceAt } from "../../src/transport/demo-faults.ts";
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
