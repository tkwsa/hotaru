/** デモで起こすこと。auto は、ときどき順番に障害を起こす */
export const DEMO_SCENARIOS = ["auto", "normal", "database", "slow-payment"] as const;

export type DemoScenario = (typeof DEMO_SCENARIOS)[number];

/** 知らない名前は auto にする */
export function toDemoScenario(value: string | null): DemoScenario {
  const known = DEMO_SCENARIOS.find(function isSame(scenario) {
    return scenario === value;
  });
  return known ?? "auto";
}
