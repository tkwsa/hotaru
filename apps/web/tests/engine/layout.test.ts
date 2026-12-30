import { describe, expect, it } from "vitest";
import { pathOf } from "../../src/engine/edge-source.ts";
import { distanceToPath } from "../../src/engine/hit-test.ts";
import { type LayoutResult, layeredLayout } from "../../src/engine/layout.ts";
import { alignToPrevious } from "../../src/engine/layout-plan.ts";

const size = { width: 140, height: 44 };

function redisPath(positions: LayoutResult["positions"], routes: LayoutResult["routes"]) {
  const shape = { ...size, radius: 10 };
  const nodeViews = new Map([
    ["users", shape],
    ["redis", shape],
  ]);
  const path = pathOf({ positions, nodeViews, routes }, { source: "users", target: "redis" });
  if (path === undefined) throw new Error("missing path");
  return path;
}

describe("layeredLayout", () => {
  it("places callers to the left of callees", async () => {
    const { positions } = await layeredLayout(
      [
        { id: "web", ...size },
        { id: "api", ...size },
        { id: "db", ...size },
      ],
      [
        { source: "web", target: "api" },
        { source: "api", target: "db" },
      ],
      "RIGHT",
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
    const { positions } = await layeredLayout(
      [
        { id: "api", ...size },
        { id: "users", ...size },
        { id: "orders", ...size },
      ],
      [
        { source: "api", target: "users" },
        { source: "api", target: "orders" },
      ],
      "RIGHT",
    );
    const users = positions.get("users");
    const orders = positions.get("orders");
    if (users === undefined || orders === undefined) throw new Error("missing position");
    expect(Math.abs(users.y - orders.y)).toBeGreaterThanOrEqual(size.height);
  });

  it("routes an edge that skips a layer around the node in between", async () => {
    const { positions, routes } = await layeredLayout(
      [
        { id: "users", ...size },
        { id: "postgres", ...size },
        { id: "redis", ...size },
      ],
      [
        { source: "users", target: "postgres" },
        { source: "postgres", target: "redis" },
        { source: "users", target: "redis" },
      ],
      "RIGHT",
    );
    const users = positions.get("users");
    const postgres = positions.get("postgres");
    const redis = positions.get("redis");
    if (users === undefined || postgres === undefined || redis === undefined) {
      throw new Error("missing position");
    }
    const path = redisPath(positions, routes);
    expect(path.route.length).toBeGreaterThan(0);
    // the drawn path must stay clear of the postgres box
    expect(distanceToPath(postgres, path)).toBeGreaterThan(size.height / 2);
  });

  it("places callees below their callers and routes around nodes when going down", async () => {
    const { positions, routes } = await layeredLayout(
      [
        { id: "users", ...size },
        { id: "postgres", ...size },
        { id: "redis", ...size },
      ],
      [
        { source: "users", target: "postgres" },
        { source: "postgres", target: "redis" },
        { source: "users", target: "redis" },
      ],
      "DOWN",
    );
    const users = positions.get("users");
    const postgres = positions.get("postgres");
    const redis = positions.get("redis");
    if (users === undefined || postgres === undefined || redis === undefined) {
      throw new Error("missing position");
    }
    expect(users.y).toBeLessThan(postgres.y);
    expect(postgres.y).toBeLessThan(redis.y);
    // the drawn path must stay clear of the postgres box
    const path = redisPath(positions, routes);
    expect(distanceToPath(postgres, path)).toBeGreaterThan(size.width / 2);
  });

  it("draws edges between neighbouring layers straight, even next to a wider node", async () => {
    const { routes } = await layeredLayout(
      [
        { id: "api", ...size },
        { id: "db", width: 60, height: 44 },
        { id: "notification-service-with-a-long-name", width: 320, height: 44 },
      ],
      [
        { source: "api", target: "db" },
        { source: "api", target: "notification-service-with-a-long-name" },
      ],
      "RIGHT",
    );
    expect(routes.size).toBe(0);
  });

  it("ignores edges to unknown nodes", async () => {
    const { positions } = await layeredLayout(
      [{ id: "a", ...size }],
      [{ source: "a", target: "x" }],
      "RIGHT",
    );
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
