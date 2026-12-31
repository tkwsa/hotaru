import type { Env } from "./env.ts";

type ServerEnv = Pick<Env, "HISTORY_SIZE" | "LOGS_SIZE" | "MCP" | "SPLIT_BY">;

/** Go のサーバーの起動オプション */
export function serverArgs(env: ServerEnv): string[] {
  return [
    `-history=${env.HISTORY_SIZE}`,
    `-logs=${env.LOGS_SIZE}`,
    `-mcp=${env.MCP}`,
    `-split-by=${env.SPLIT_BY}`,
  ];
}
