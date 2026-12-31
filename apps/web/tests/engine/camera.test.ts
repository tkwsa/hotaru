import { describe, expect, it } from "vitest";
import { Camera, MAX_SCALE, MIN_SCALE } from "../../src/engine/camera.ts";

describe("Camera", () => {
  it("converts between world and screen coordinates", () => {
    const camera = new Camera();
    camera.x = 100;
    camera.y = 50;
    camera.scale = 2;
    expect(camera.worldToScreen({ x: 10, y: 20 })).toEqual({ x: 120, y: 90 });
    expect(camera.screenToWorld({ x: 120, y: 90 })).toEqual({ x: 10, y: 20 });
  });

  it("keeps the world point under the anchor fixed while zooming", () => {
    const camera = new Camera();
    camera.x = 30;
    camera.y = -10;
    const anchor = { x: 200, y: 150 };
    const before = camera.screenToWorld(anchor);
    camera.zoomAt(anchor, 1.5);
    expect(camera.scale).toBeCloseTo(1.5);
    const after = camera.screenToWorld(anchor);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("centers a point, zooming in only when it is too small to read", () => {
    const viewport = { width: 800, height: 600 };
    const camera = new Camera();
    camera.scale = 0.5;
    camera.centerOn({ x: 100, y: 20 }, viewport, 1);
    expect(camera.scale).toBe(1);
    expect(camera.worldToScreen({ x: 100, y: 20 })).toEqual({ x: 400, y: 300 });
    camera.scale = 2;
    camera.centerOn({ x: 100, y: 20 }, viewport, 1);
    expect(camera.scale).toBe(2);
  });

  it("clamps the zoom scale", () => {
    const camera = new Camera();
    camera.zoomAt({ x: 0, y: 0 }, 100);
    expect(camera.scale).toBe(MAX_SCALE);
    camera.zoomAt({ x: 0, y: 0 }, 0.0001);
    expect(camera.scale).toBe(MIN_SCALE);
  });

  it("pans by screen pixels", () => {
    const camera = new Camera();
    camera.panBy(5, -3);
    expect({ x: camera.x, y: camera.y }).toEqual({ x: 5, y: -3 });
  });

  it("fits the bounds into a narrow viewport and centers them", () => {
    const camera = new Camera();
    const bounds = { minX: -400, minY: -100, maxX: 400, maxY: 100 };
    camera.fit(bounds, { width: 400, height: 600 }, 20, 1.5);
    expect(camera.scale).toBeCloseTo(360 / 800);
    const topLeft = camera.worldToScreen({ x: bounds.minX, y: bounds.minY });
    const bottomRight = camera.worldToScreen({ x: bounds.maxX, y: bounds.maxY });
    expect(topLeft.x).toBeCloseTo(20);
    expect(bottomRight.x).toBeCloseTo(380);
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(300);
  });

  it("does not zoom in beyond maxScale when fitting small content", () => {
    const camera = new Camera();
    camera.fit({ minX: 0, minY: 0, maxX: 10, maxY: 10 }, { width: 1000, height: 1000 }, 0, 1.5);
    expect(camera.scale).toBe(1.5);
  });
});
