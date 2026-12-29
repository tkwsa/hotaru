import type { Inspector } from "../inspector/use-inspector.ts";

export type InspectorView = Pick<Inspector, "selection" | "timeline" | "focusedCall"> & {
  replayControl: Pick<Inspector["replayControl"], "replay">;
};

/** before から after までに、利用者が別のものを見始めたか。再生が終わっただけなら含めない */
export function hasMovedOn(before: InspectorView, after: InspectorView): boolean {
  const { replay } = after.replayControl;
  return (
    before.selection !== after.selection ||
    // timeline は 1 秒ごとに作り直されるので、ID で比べる
    before.timeline?.id !== after.timeline?.id ||
    before.focusedCall !== after.focusedCall ||
    (replay !== undefined && replay !== before.replayControl.replay)
  );
}
