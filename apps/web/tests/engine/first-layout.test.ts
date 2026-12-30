import type { Application } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import { FirstLayout, type LayoutState } from "../../src/engine/first-layout.ts";
import type { Scene } from "../../src/engine/scene.ts";
import type { ViewCamera } from "../../src/engine/view-camera.ts";

function setup(nodes: number, visible: boolean) {
  const app = { stop: vi.fn(), start: vi.fn() };
  const scene = { nodeViews: { size: nodes }, world: { visible } };
  const states: LayoutState[] = [];
  const layout = new FirstLayout(
    app as unknown as Application,
    scene as unknown as Scene,
    { follow: vi.fn() } as unknown as ViewCamera,
    (state) => states.push(state),
  );
  return { app, scene, states, layout };
}

describe("FirstLayout", () => {
  it("tells to wait for the first graph, then draws it", () => {
    const { app, scene, states, layout } = setup(0, false);
    layout.begin();
    layout.events.onLaidOut(undefined);
    expect(app.start).not.toHaveBeenCalled();
    scene.world.visible = true;
    layout.events.onLaidOut(undefined);
    expect(app.start).toHaveBeenCalledTimes(1);
    expect(states).toEqual(["arranging", "ready"]);
  });

  it("keeps the last picture of the graph before without a word", () => {
    const { app, states, layout } = setup(3, true);
    layout.begin();
    expect(app.stop).toHaveBeenCalledTimes(1);
    expect(states).toEqual([]);
  });

  it("draws again and tells when there is no layout to show", () => {
    const { app, scene, states, layout } = setup(3, true);
    layout.begin();
    scene.world.visible = false;
    layout.events.onFailed();
    expect(app.start).toHaveBeenCalledTimes(1);
    expect(states).toEqual(["failed"]);
  });

  it("keeps the graph when only a later layout fails", () => {
    const { states, layout } = setup(3, true);
    layout.events.onFailed();
    expect(states).toEqual([]);
  });
});
