import type { Hotaru } from "./hotaru.ts";

/** wrangler.jsonc の設定。OTLP_TOKEN だけは secret で入れる */
export type Env = {
  HOTARU: DurableObjectNamespace<Hotaru>;
  WEB: Fetcher;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  OTLP_TOKEN?: string;
  HISTORY_SIZE: string;
  LOGS_SIZE: string;
  MCP: string;
  SPLIT_BY: string;
};
