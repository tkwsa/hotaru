import { create } from "zustand";
import type { DemoScenario } from "../model/demo-scenario.ts";
import { forgetDemoFailures } from "./incidents.ts";

type DemoScenarioState = {
  scenario: DemoScenario;
  /** 選んだ時刻。auto の障害の順番は、ここから数える */
  chosenAt: number;
  choose: (scenario: DemoScenario) => void;
};

/** デモで選んでいるシナリオ */
export const useDemoScenario = create<DemoScenarioState>()(function initDemoScenario(set) {
  return {
    scenario: "auto",
    chosenAt: Date.now(),
    choose(scenario) {
      forgetDemoFailures();
      set({ scenario, chosenAt: Date.now() });
    },
  };
});

export function selectScenario(state: DemoScenarioState): DemoScenario {
  return state.scenario;
}
