import { describe, expect, it } from "vitest";
import { alignToPrevious, layeredLayout } from "../../src/engine/layout.ts";

const size = { width: 140, height: 44 };

describe("layeredLayout", () => {
  it("places callers to the left of callees", async () => {
    const positions = await layeredLayout(
      [
        { id: "web", ...size },
        { id: "api", ...size },
        { id: "db", ...size },
      ],
      [
        { source: "web", target: "api" },
        { source: "api", target: "db" },
      ],
    );
    const web = positions.get("web");
    const api = positions.get("api");
    const db = positions.get("db");
    if (web === undefined || api === undefined || db === undefined) {
      throw new Error("missing position");
    }
    expect(web.x).toBeLessThan(api.x);
    expect(api.x).toBeLessThan(db.x);
  });

  it("does not overlap nodes in the same layer", async () => {
    const positions = await layeredLayout(
      [
        { id: "api", ...size },
        { id: "users", ...size },
        { id: "orders", ...size },
      ],
      [
        { source: "api", target: "users" },
        { source: "api", target: "orders" },
      ],
    );
    const users = positions.get("users");
    const orders = positions.get("orders");
    if (users === undefined || orders === undefined) throw new Error("missing position");
    expect(Math.abs(users.y - orders.y)).toBeGreaterThanOrEqual(size.height);
  });

  it("ignores edges to unknown nodes", async () => {
    const positions = await layeredLayout([{ id: "a", ...size }], [{ source: "a", target: "x" }]);
    expect([...positions.keys()]).toEqual(["a"]);
  });
});

describe("alignToPrevious", () => {
  it("shifts the layout so that the shared nodes keep their centroid", () => {
    const aligned = alignToPrevious(
      new Map([
        ["a", { x: 0, y: 0 }],
        ["b", { x: 100, y: 0 }],
        ["new", { x: 200, y: 50 }],
      ]),
      new Map([
        ["a", { x: 500, y: 300 }],
        ["b", { x: 620, y: 300 }],
      ]),
    );
    expect(aligned.get("a")).toEqual({ x: 510, y: 300 });
    expect(aligned.get("b")).toEqual({ x: 610, y: 300 });
    expect(aligned.get("new")).toEqual({ x: 710, y: 350 });
  });

  it("keeps the layout as is when no node is shared", () => {
    const next = new Map([["a", { x: 1, y: 2 }]]);
    expect(alignToPrevious(next, new Map())).toEqual(next);
  });
});
