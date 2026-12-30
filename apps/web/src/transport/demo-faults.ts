import type { DemoScenario } from "../model/demo-scenario.ts";

/** デモのサービスに起きている不調 */
export type DemoTrouble = { service: string; kind: "failing" | "slow" };

/** 順番に失敗させるサービス */
const FAULTY_SERVICES = ["payment-service", "postgres", "inventory-service"] as const;
const CYCLE_MS = 180_000;
/** 「おまかせ」を始めてから、最初に失敗し始めるまで */
const FAULT_START_MS = 45_000;
const FAULT_DURATION_MS = 40_000;

/** 「おまかせ」を始めてからの時間で、わざと失敗させるサービスを決める。障害の知らせを見せるために使う */
export function faultyServiceAt(elapsedMs: number): string | undefined {
  const inCycle = elapsedMs % CYCLE_MS;
  if (inCycle < FAULT_START_MS || inCycle >= FAULT_START_MS + FAULT_DURATION_MS) {
    return undefined;
  }
  return FAULTY_SERVICES[Math.floor(elapsedMs / CYCLE_MS) % FAULTY_SERVICES.length];
}

/** シナリオを選んでからの時間で、今どのサービスがどう不調かを決める */
export function troubleAt(scenario: DemoScenario, elapsedMs: number): DemoTrouble | undefined {
  switch (scenario) {
    case "normal":
      return undefined;
    case "database":
      return { service: "postgres", kind: "failing" };
    case "slow-payment":
      return { service: "payment-service", kind: "slow" };
    case "auto": {
      const service = faultyServiceAt(elapsedMs);
      return service === undefined ? undefined : { service, kind: "failing" };
    }
  }
}
