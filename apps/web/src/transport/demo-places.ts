import type { Place } from "../model/communication-event.ts";

/** 各サービスの 2 つの Pod が乗るノード。データベースと外部のサービスは、場所を送ってこない役 */
const NODES: Readonly<Record<string, readonly [string, string]>> = {
  "api-gateway": ["node-a", "node-b"],
  "user-service": ["node-a", "node-c"],
  "order-service": ["node-b", "node-c"],
  "payment-service": ["node-a", "node-b"],
  "inventory-service": ["node-c", "node-a"],
  "notification-service": ["node-b", "node-c"],
};
const POD_SUFFIXES = ["7d9f-abc12", "7d9f-xyz89"] as const;

export type DemoPlace = {
  place: Place | undefined;
  /** 障害のときに失敗する側か。Pod が 2 つあるサービスは片方だけ、場所の無いサービスは全体が失敗する */
  isFragile: boolean;
};

/** デモの通信を受ける Pod を、turn で交互に選ぶ */
export function demoPlaceOf(service: string, turn: number): DemoPlace {
  const nodes = NODES[service];
  if (nodes === undefined) {
    return { place: undefined, isFragile: true };
  }
  const index = turn % 2 === 0 ? 0 : 1;
  return {
    place: { instance: `${service}-${POD_SUFFIXES[index]}`, host: nodes[index] },
    isFragile: index === 1,
  };
}
