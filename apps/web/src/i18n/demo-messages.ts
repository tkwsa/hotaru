import type { DemoScenario } from "../model/demo-scenario.ts";

export type DemoMessages = {
  scenario: string;
  scenarios: Record<DemoScenario, string>;
};

export const EN_DEMO: DemoMessages = {
  scenario: "Demo scenario",
  scenarios: {
    auto: "Automatic",
    normal: "Normal traffic",
    database: "Database failure",
    "slow-payment": "Slow payments",
  },
};

export const JA_DEMO: DemoMessages = {
  scenario: "デモのシナリオ",
  scenarios: {
    auto: "おまかせ",
    normal: "通常",
    database: "DB の障害",
    "slow-payment": "決済の遅延",
  },
};
