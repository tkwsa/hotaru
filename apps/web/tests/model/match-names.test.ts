import { describe, expect, it } from "vitest";
import { matchNames } from "../../src/model/match-names.ts";

describe("matchNames", () => {
  it("puts names starting with the query first, ignoring case", () => {
    const names = ["user-service", "Order-service", "service-mesh", "redis"];
    expect(matchNames(names, " SERVICE ")).toEqual([
      "service-mesh",
      "Order-service",
      "user-service",
    ]);
  });

  it("finds nothing for an empty query and limits the matches", () => {
    expect(matchNames(["a"], "  ")).toEqual([]);
    expect(
      matchNames(
        Array.from({ length: 20 }, (_, i) => `api-${i}`),
        "api",
      ),
    ).toHaveLength(8);
  });
});
