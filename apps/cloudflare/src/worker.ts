import type { Env } from "./env.ts";
import { refuse } from "./guard.ts";
import { isOtlpPath, isServerPath } from "./paths.ts";

export { Hotaru } from "./hotaru.ts";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const refusal = await refuse(request, env);
    if (refusal !== undefined) {
      return refusal;
    }
    const { pathname } = new URL(request.url);
    return isOtlpPath(pathname) || isServerPath(pathname)
      ? env.HOTARU.getByName("hotaru").fetch(request)
      : env.WEB.fetch(request);
  },
};
