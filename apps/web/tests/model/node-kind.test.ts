import { describe, expect, it } from "vitest";
import { addKinds, kindsOf, type NodeKinds, type PeerKind } from "../../src/model/node-kind.ts";

function after(...calls: [string, string, PeerKind?][]): NodeKinds {
  let kinds: NodeKinds = new Map();
  for (const [source, target, targetKind] of calls) {
    kinds = addKinds(kinds, { source, target, targetKind });
  }
  return kinds;
}

// サーバーの topology_test.go と同じ決め方
describe("addKinds", () => {
  it("keeps the database attributes over a missing span", () => {
    const kinds = after(["api", "db", "database"], ["api", "db", "unreported"]);
    expect([...kinds]).toEqual([
      ["api", undefined],
      ["db", "database"],
    ]);
  });

  it("takes a service that reported once for a service", () => {
    const kinds = after(
      ["api", "stock", "unreported"],
      ["api", "stock"],
      ["api", "stock", "unreported"],
    );
    expect(kinds.get("stock")).toBeUndefined();
    expect(kinds.has("stock")).toBe(true);
  });

  it("takes a node that makes calls for a service", () => {
    const kinds = after(["api", "mail", "unreported"], ["mail", "smtp", "unreported"]);
    expect(kinds.get("mail")).toBeUndefined();
    expect(kinds.get("smtp")).toBe("unreported");
  });

  it("does not depend on the order of the calls", () => {
    const calls: [string, string, PeerKind][] = [
      ["a", "store", "cache"],
      ["b", "store", "database"],
    ];
    expect(after(...calls).get("store")).toBe("cache");
    expect(after(...calls.toReversed()).get("store")).toBe("cache");
  });

  it("returns the same map when nothing is new", () => {
    const kinds = after(["api", "db", "database"]);
    expect(addKinds(kinds, { source: "api", target: "db", targetKind: "database" })).toBe(kinds);
  });
});

describe("kindsOf", () => {
  it("reads the kinds of a snapshot", () => {
    const nodes = [
      { id: "api", label: "api" },
      { id: "redis", label: "redis", kind: "cache" as const },
    ];
    expect([...kindsOf({ nodes, edges: [] })]).toEqual([
      ["api", undefined],
      ["redis", "cache"],
    ]);
  });
});
