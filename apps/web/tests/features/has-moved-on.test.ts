import { describe, expect, it } from "vitest";
import { hasMovedOn, type InspectorView } from "../../src/features/traces/has-moved-on.ts";
import { createReplay } from "../../src/model/replay.ts";
import { createTrace } from "../../src/model/trace.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";

const TIMELINE = buildTimeline(createTrace("a"));
const REPLAY = createReplay(TIMELINE, 0);

function view(changes: Partial<InspectorView> = {}): InspectorView {
  return {
    selection: undefined,
    timeline: TIMELINE,
    focusedCall: undefined,
    replayControl: { replay: undefined },
    ...changes,
  };
}

describe("hasMovedOn", () => {
  it.each([
    ["a service was selected", view({ selection: { kind: "node", id: "web" } })],
    ["another trace was opened", view({ timeline: buildTimeline(createTrace("b")) })],
    ["the trace was closed", view({ timeline: undefined })],
    ["a replay started", view({ replayControl: { replay: REPLAY } })],
  ])("is true when %s", (_, after) => {
    expect(hasMovedOn(view(), after)).toBe(true);
  });

  it("ignores a rebuilt timeline and a replay that ended", () => {
    const before = view({ replayControl: { replay: REPLAY } });
    expect(hasMovedOn(before, view({ timeline: buildTimeline(createTrace("a")) }))).toBe(false);
  });
});
