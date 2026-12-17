import type { CommunicationSource } from "../model/communication-source.ts";
import { createDemoSource } from "./demo-source.ts";
import { createWebSocketSource } from "./websocket-source.ts";

export type SourceEnv = {
  MODE: string;
  VITE_SERVER_URL?: string;
};

/** 同じオリジンの /ws。開発時は Vite がサーバーへ中継する（vite.config.ts）。 */
export function defaultServerUrl(location: Pick<Location, "protocol" | "host">): string {
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  return `${scheme}://${location.host}/ws`;
}

/**
 * `vite --mode server` で起動したときはサーバーに、それ以外はブラウザ内のダミーにつなぐ。
 * demoEventsPerSecond を渡すと、ダミーを一定流量で流す。
 */
export function createCommunicationSource(
  env: SourceEnv,
  location: Pick<Location, "protocol" | "host">,
  demoEventsPerSecond?: number,
): CommunicationSource {
  if (env.MODE !== "server") {
    return createDemoSource({ eventsPerSecond: demoEventsPerSecond });
  }
  return createWebSocketSource({ url: env.VITE_SERVER_URL || defaultServerUrl(location) });
}
