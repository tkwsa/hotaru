import { DEMO_SCENARIOS, toDemoScenario } from "../../model/demo-scenario.ts";
import { selectScenario, useDemoScenario } from "../../stores/demo-scenario.ts";
import { useMessages } from "../../stores/locale.ts";

/** デモで起こすことの選択欄。選ぶとすぐ始まる */
export function ScenarioSelect() {
  const t = useMessages().demo;
  const scenario = useDemoScenario(selectScenario);
  return (
    <label className="scenario">
      {t.scenario}
      <select
        value={scenario}
        onChange={function choose(event) {
          useDemoScenario.getState().choose(toDemoScenario(event.target.value));
        }}
      >
        {DEMO_SCENARIOS.map(function renderOption(option) {
          return (
            <option key={option} value={option}>
              {t.scenarios[option]}
            </option>
          );
        })}
      </select>
    </label>
  );
}
