import type { Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import type { Bounds } from "../../src/engine/camera.ts";
import { Framing } from "../../src/engine/framing.ts";
import type { Covers } from "../../src/engine/panel-covers.ts";
import type { Scene } from "../../src/engine/scene.ts";
import { ViewCamera } from "../../src/engine/view-camera.ts";
import type { Point } from "../../src/model/topology.ts";

const SIZE = { width: 140, height: 44 };
const HUD = { minX: 16, minY: 16, maxX: 336, maxY: 316 };
const DETAIL = { minX: 560, minY: 16, maxX: 884, maxY: 500 };

function setup(nodes: Record<string, Point>, covers: { hud?: Bounds; detail?: Bounds } = {}) {
  const positions = new Map(Object.entries(nodes));
  const screen = { width: 900, height: 600 };
  const world = { visible: true, position: { set() {} }, scale: { set() {} } };
  const camera = new ViewCamera(world as unknown as Container, screen);
  const nodeViews = new Map([...positions.keys()].map((id) => [id, SIZE]));
  const fixed = () => (covers.hud ? [covers.hud] : []);
  const all: Covers["all"] = () => [...fixed(), ...(covers.detail ? [covers.detail] : [])];
  const framing = new Framing({ nodeViews, world } as unknown as Scene, camera, { fixed, all });
  /** ノードの中心の、画面での位置 */
  function at(id: string): Point {
    const origin = camera.screenToWorld({ x: 0, y: 0 });
    const { x, y } = positions.get(id) ?? { x: 0, y: 0 };
    return { x: (x - origin.x) * camera.scale, y: (y - origin.y) * camera.scale };
  }
  return { framing, camera, positions, covers, screen, world, at };
}

describe("Framing", () => {
  it("moves the picked node out from under a panel, by no more than needed", () => {
    const { framing, camera, positions, covers, at } = setup({
      a: { x: 0, y: 0 },
      b: { x: 600, y: 0 },
    });
    framing.follow(positions);
    const before = at("b");
    expect(before.x + SIZE.width / 2).toBeGreaterThan(DETAIL.minX);
    const { scale } = camera;
    covers.detail = DETAIL;
    framing.pick("b");
    framing.reveal(positions);
    expect(camera.scale).toBe(scale);
    // すぐ下の狭い帯ではなく、左の広い所に出す
    expect(at("b").y).toBeCloseTo(before.y);
    expect(at("b").x + (SIZE.width / 2) * scale).toBeCloseTo(DETAIL.minX - 12);
    covers.detail = undefined;
    framing.release(positions);
    expect(at("b").x).toBeCloseTo(before.x);
  });

  it("does not move when the picked node is visible, or has nowhere to go", () => {
    const { framing, positions, covers, at } = setup({ a: { x: 0, y: 0 }, b: { x: 600, y: 0 } });
    framing.follow(positions);
    const before = at("a");
    covers.detail = DETAIL;
    framing.pick("a");
    framing.reveal(positions);
    expect(at("a")).toEqual(before);
    covers.detail = { minX: 0, minY: 0, maxX: 900, maxY: 580 };
    framing.reveal(positions);
    expect(at("a")).toEqual(before);
  });

  it("brings back a node that was panned off the screen, but only when it is picked", () => {
    const { framing, camera, positions, at } = setup({ a: { x: 0, y: 0 }, b: { x: 600, y: 0 } });
    framing.follow(positions);
    camera.panBy(-2000, 0);
    framing.follow(positions);
    expect(at("a").x).toBeLessThan(0);
    framing.pick("a");
    framing.reveal(positions);
    expect(at("a").x - (SIZE.width / 2) * camera.scale).toBeCloseTo(12);
  });

  it("fits the graph beside the fixed panel when a node would be under it", () => {
    const { framing, camera, positions, at } = setup(
      { a: { x: 0, y: 0 }, b: { x: 300, y: 200 }, c: { x: 0, y: 400 } },
      { hud: HUD },
    );
    framing.follow(positions);
    expect(at("a").x - (SIZE.width / 2) * camera.scale).toBeGreaterThan(HUD.maxX);
    expect(camera.scale).toBeGreaterThanOrEqual(0.6);
  });

  it("does not avoid the fixed panel when names would become unreadable", () => {
    const nodes = { a: { x: 0, y: 0 }, b: { x: 1000, y: 600 }, c: { x: 0, y: 600 } };
    const avoiding = setup(nodes, { hud: HUD });
    const plain = setup(nodes);
    avoiding.framing.follow(avoiding.positions);
    plain.framing.follow(plain.positions);
    expect(avoiding.camera.scale).toBe(plain.camera.scale);
  });

  it("centers a node in the part that no panel covers, and again after the layout moved it", () => {
    const { framing, camera, positions, at } = setup(
      { a: { x: 0, y: 0 }, b: { x: 600, y: 0 } },
      { detail: DETAIL },
    );
    framing.follow(positions);
    framing.pick("b");
    framing.center(positions);
    expect(camera.scale).toBeGreaterThanOrEqual(1);
    expect(at("b").x).toBeCloseTo(DETAIL.minX / 2);
    expect(at("b").y).toBeCloseTo(300);
    positions.set("b", { x: 100, y: 500 });
    framing.follow(positions);
    expect(at("b").x).toBeCloseTo(DETAIL.minX / 2);
    expect(at("b").y).toBeCloseTo(300);
    camera.panBy(50, 0);
    positions.set("b", { x: 0, y: 0 });
    framing.follow(positions);
    expect(at("b").x).not.toBeCloseTo(DETAIL.minX / 2);
  });

  it("centers a node that was searched before the first layout", () => {
    const { framing, positions, world, at } = setup({ a: { x: 0, y: 0 }, b: { x: 600, y: 0 } });
    world.visible = false;
    framing.pick("b");
    framing.center(positions);
    world.visible = true;
    framing.follow(positions);
    expect(at("b").x).toBeCloseTo(450);
    expect(at("b").y).toBeCloseTo(300);
  });

  it("zooms out to center a node in a small space, and stays when there is none", () => {
    const { framing, camera, positions, covers, at } = setup({ a: { x: 0, y: 0 } });
    framing.follow(positions);
    camera.zoomByPinch({ center: { x: 0, y: 0 }, move: { x: 0, y: 0 }, factor: 3 });
    covers.detail = { minX: 0, minY: 0, maxX: 900, maxY: 520 };
    framing.pick("a");
    framing.center(positions);
    expect(camera.scale).toBe(1);
    expect(at("a").y).toBeCloseTo(560);
    covers.detail = { minX: 0, minY: 0, maxX: 900, maxY: 580 };
    framing.center(positions);
    expect(at("a").y).toBeCloseTo(560);
  });

  it("zooms in on the picked node and its peers when the whole graph is small", () => {
    const { framing, camera, positions, covers, at } = setup({
      a: { x: 0, y: 0 },
      b: { x: 300, y: 0 },
      c: { x: 600, y: 0 },
      d: { x: 1500, y: 0 },
    });
    framing.follow(positions);
    const { scale } = camera;
    expect(scale).toBeLessThan(0.6);
    covers.detail = DETAIL;
    framing.focus(new Set(["a", "b"]), positions, false);
    expect(camera.scale).toBe(1);
    expect(at("a").x - SIZE.width / 2).toBeGreaterThanOrEqual(0);
    expect(at("b").x + SIZE.width / 2).toBeLessThanOrEqual(DETAIL.minX);
    // 相手が多くて収まらないときは、選んだノードを読める大きさで出す
    framing.pick("b");
    framing.focus(new Set(["a", "b", "d"]), positions, false);
    expect(camera.scale).toBeGreaterThanOrEqual(0.6);
    expect(at("b").x).toBeCloseTo(DETAIL.minX / 2);
    covers.detail = undefined;
    framing.focus(new Set(), positions, false);
    framing.release(positions);
    expect(camera.scale).toBe(scale);
  });

  it("does not zoom in when names are readable, or after the user moved the graph", () => {
    const near = setup({ a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, c: { x: 600, y: 0 } });
    near.framing.follow(near.positions);
    const { scale } = near.camera;
    near.framing.focus(new Set(["a", "b"]), near.positions, false);
    expect(near.camera.scale).toBe(scale);

    const far = setup({ a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, d: { x: 1500, y: 0 } });
    far.framing.follow(far.positions);
    far.camera.panBy(10, 0);
    const before = far.at("a");
    far.framing.focus(new Set(["a", "b"]), far.positions, true);
    expect(far.at("a")).toEqual(before);
  });

  it("moves from a searched node to the trace that was opened there", () => {
    const { framing, camera, positions } = setup({
      a: { x: 0, y: 0 },
      b: { x: 300, y: 0 },
      d: { x: 1500, y: 0 },
    });
    framing.pick("b");
    framing.center(positions);
    framing.focus(new Set(["a", "b"]), positions, true);
    expect(camera.toScreen({ minX: 0, minY: 0, maxX: 300, maxY: 0 }).minX).toBeGreaterThan(0);
    expect(camera.movedByUser).toBe(false);
  });

  it("stops following the picked node after showing the whole graph", () => {
    const { framing, positions, covers, at } = setup({ a: { x: 0, y: 0 }, b: { x: 600, y: 0 } });
    framing.follow(positions);
    const whole = at("b");
    covers.detail = DETAIL;
    framing.pick("b");
    framing.reveal(positions);
    framing.refit(positions);
    framing.follow(positions);
    expect(at("b")).toEqual(whole);
  });
});
