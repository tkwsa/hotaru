import type { GoServer } from "./go-server.ts";
import { isOtlpPath } from "./paths.ts";

/** Go の receiver の上限と同じ。Go に渡す前に断り、メモリを使い切らないようにする */
const MAX_BODY_BYTES = 16 * 1024 * 1024;

/** Go は 30 秒で自分から打ち切る（internal/embed）。それでも答えないなら、壊れている */
const GO_TIMEOUT_MS = 45_000;

/** Go のサーバーに 1 つのリクエストを渡す。Go が壊れて答えないときは例外になる */
export async function askGo(server: GoServer, request: Request): Promise<Response> {
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES) {
    return new Response("The body is too large.\n", { status: 413 });
  }
  const body = new Uint8Array(await request.arrayBuffer());
  const { promise, resolve, reject } = Promise.withResolvers<Response>();
  const timer = setTimeout(reject, GO_TIMEOUT_MS, new Error("The Go server did not answer"));
  try {
    server.serve(
      isOtlpPath(new URL(request.url).pathname),
      request.method,
      request.url,
      [...request.headers],
      body,
      function respond(status, headers, answer) {
        resolve(toResponse(status, headers, answer));
      },
    );
    return await promise;
  } finally {
    clearTimeout(timer);
  }
}

/** ここで例外を投げると Go ごと止まるので、作れない応答は 500 にする */
function toResponse(status: number, headers: [string, string][], body: Uint8Array): Response {
  try {
    const isEmpty = status === 204 || status === 304;
    return new Response(isEmpty ? null : body, { status, headers });
  } catch (error) {
    console.error("The Go server gave an invalid response", error);
    return new Response(null, { status: 500 });
  }
}
