import { passedAccess } from "./access.ts";
import type { Env } from "./env.ts";
import { isOtlpPath } from "./paths.ts";
import { hasSenderToken } from "./sender-token.ts";

type GuardEnv = Pick<Env, "ACCESS_TEAM_DOMAIN" | "ACCESS_AUD" | "OTLP_TOKEN">;

/** 使わせない相手への応答。使ってよければ undefined */
export async function refuse(request: Request, env: GuardEnv): Promise<Response | undefined> {
  const url = new URL(request.url);
  return isOtlpPath(url.pathname) ? refuseSender(request, env) : refuseViewer(request, url, env);
}

async function refuseSender(request: Request, env: GuardEnv): Promise<Response | undefined> {
  if (!env.OTLP_TOKEN) {
    return answer(503, "Set the secret OTLP_TOKEN to let applications send traces.");
  }
  return (await hasSenderToken(request, env.OTLP_TOKEN))
    ? undefined
    : answer(401, "Send the header Authorization: Bearer <OTLP_TOKEN>.");
}

async function refuseViewer(
  request: Request,
  url: URL,
  env: GuardEnv,
): Promise<Response | undefined> {
  // ブラウザは、ほかのサイトのページからの WebSocket にも Cookie を付けるので、Access だけでは止まらない
  const origin = request.headers.get("Origin");
  if (url.pathname === "/ws" && origin !== null && origin !== url.origin) {
    return answer(403, "Origin not allowed.");
  }
  // pnpm dev のとき。Cloudflare に置いた Worker には、この名前では届かない
  if (url.hostname === "localhost") {
    return undefined;
  }
  const { ACCESS_TEAM_DOMAIN: teamDomain, ACCESS_AUD: aud } = env;
  if (!teamDomain || !aud) {
    return answer(503, "Set ACCESS_TEAM_DOMAIN and ACCESS_AUD in wrangler.jsonc to open hotaru.");
  }
  return (await passedAccess(request, { teamDomain, aud }))
    ? undefined
    : answer(403, "Open hotaru through Cloudflare Access.");
}

function answer(status: number, message: string): Response {
  return new Response(`${message}\n`, { status, headers: { "Cache-Control": "no-store" } });
}
