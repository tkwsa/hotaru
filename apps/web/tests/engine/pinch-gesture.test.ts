import { describe, expect, it } from "vitest";
import { PinchGesture } from "../../src/engine/pinch-gesture.ts";
import type { Point } from "../../src/model/topology.ts";

function touch(pointerId: number, global: Point, isPrimary: boolean) {
  return { pointerId, pointerType: "touch", isPrimary, global };
}

function pinching(): PinchGesture {
  const pinch = new PinchGesture();
  pinch.press(touch(1, { x: 0, y: 0 }, true));
  pinch.press(touch(2, { x: 100, y: 0 }, false));
  return pinch;
}

describe("PinchGesture", () => {
  it("does nothing with one finger", () => {
    const pinch = new PinchGesture();
    pinch.press(touch(1, { x: 0, y: 0 }, true));
    expect(pinch.active).toBe(false);
    expect(pinch.moveTo({ pointerId: 1, global: { x: 9, y: 9 } })).toBeUndefined();
  });

  it("leaves the mouse alone", () => {
    const pinch = pinching();
    pinch.release(2);
    pinch.press({ ...touch(2, { x: 1, y: 1 }, false), pointerType: "mouse" });
    expect(pinch.active).toBe(false);
  });

  it("turns the distance into zoom and the midpoint into a move", () => {
    expect(pinching().moveTo({ pointerId: 2, global: { x: 200, y: 0 } })).toEqual({
      center: { x: 100, y: 0 },
      move: { x: 50, y: 0 },
      factor: 2,
    });
  });

  it("starts from where the first finger has moved to", () => {
    const pinch = new PinchGesture();
    pinch.press(touch(1, { x: 100, y: 0 }, true));
    pinch.moveTo({ pointerId: 1, global: { x: 200, y: 0 } });
    pinch.press(touch(2, { x: 300, y: 0 }, false));
    expect(pinch.moveTo({ pointerId: 1, global: { x: 201, y: 0 } })).toEqual({
      center: { x: 250.5, y: 0 },
      move: { x: 0.5, y: 0 },
      factor: 0.99,
    });
  });

  it("gives way to the mouse when the fingers' release never arrived", () => {
    const pinch = pinching();
    pinch.press({ ...touch(9, { x: 1, y: 1 }, true), pointerType: "mouse" });
    expect(pinch.active).toBe(false);
  });

  it("ignores a third finger and stops when one of the two is lifted", () => {
    const pinch = pinching();
    pinch.press(touch(3, { x: 50, y: 50 }, false));
    expect(pinch.moveTo({ pointerId: 3, global: { x: 60, y: 60 } })).toBeUndefined();
    pinch.release(1);
    expect(pinch.active).toBe(false);
  });

  it("forgets fingers whose release never arrived when a new touch starts", () => {
    const pinch = pinching();
    pinch.press(touch(4, { x: 5, y: 5 }, true));
    expect(pinch.active).toBe(false);
  });

  it("does not divide by zero when the fingers meet", () => {
    const pinch = pinching();
    expect(pinch.moveTo({ pointerId: 2, global: { x: 0, y: 0 } })?.factor).toBe(0.01);
    expect(pinch.moveTo({ pointerId: 2, global: { x: 50, y: 0 } })?.factor).toBe(50);
  });
});
