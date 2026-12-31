import { describe, expect, it } from "vitest";
import { Camera, MAX_SCALE, MIN_SCALE } from "../../src/engine/camera.ts";
import { wholeArea } from "../../src/engine/free-area.ts";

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

  it("centers bounds in a part of the screen without zooming", () => {
    const camera = new Camera();
    camera.scale = 2;
    const area = { minX: 100, minY: 0, maxX: 500, maxY: 300 };
    camera.centerOn({ minX: 90, minY: 10, maxX: 110, maxY: 30 }, area);
    expect(camera.scale).toBe(2);
    expect(camera.worldToScreen({ x: 100, y: 20 })).toEqual({ x: 300, y: 150 });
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
    camera.fit(bounds, wholeArea({ width: 400, height: 600 }), 20, 1.5);
    expect(camera.scale).toBeCloseTo(360 / 800);
    const topLeft = camera.worldToScreen({ x: bounds.minX, y: bounds.minY });
    const bottomRight = camera.worldToScreen({ x: bounds.maxX, y: bounds.maxY });
    expect(topLeft.x).toBeCloseTo(20);
    expect(bottomRight.x).toBeCloseTo(380);
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(300);
  });

  it("does not zoom in beyond maxScale when fitting small content", () => {
    const camera = new Camera();
    const area = wholeArea({ width: 1000, height: 1000 });
    camera.fit({ minX: 0, minY: 0, maxX: 10, maxY: 10 }, area, 0, 1.5);
    expect(camera.scale).toBe(1.5);
  });
});
