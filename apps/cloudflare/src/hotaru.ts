import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env.ts";
import { type GoServer, startGoServer } from "./go-server.ts";
import { isOtlpPath } from "./paths.ts";
import { serverArgs } from "./server-args.ts";

/** 何も来ないと Durable Object は片付けられ、メモリの履歴が消える。それより短い間隔で起こす */
const KEEP_ALIVE_MS = 30_000;

const TRY_AGAIN_LATER = 1013;

/** Go のサーバーを 1 つだけ動かす。履歴はそのメモリにある */
export class Hotaru extends DurableObject<Env> {
  private server: Promise<GoServer> | undefined;

  override async fetch(request: Request): Promise<Response> {
    const server = await this.start();
    const url = new URL(request.url);
    if (url.pathname === "/ws") {
      return watch(server);
    }
    const body = new Uint8Array(await request.arrayBuffer());
    const { promise, resolve } = Promise.withResolvers<Response>();
    server.serve(
      isOtlpPath(url.pathname),
      request.method,
      request.url,
      [...request.headers],
      body,
      function respond(status, headers, answer) {
        const isEmpty = status === 204 || status === 304;
        resolve(new Response(isEmpty ? null : answer, { status, headers }));
      },
    );
    return promise;
  }

  override async alarm(): Promise<void> {
    await this.start();
    await this.ctx.storage.setAlarm(Date.now() + KEEP_ALIVE_MS);
  }

  private start(): Promise<GoServer> {
    this.server ??= this.boot();
    return this.server;
  }

  private async boot(): Promise<GoServer> {
    const server = await startGoServer(serverArgs(this.env), this.restart.bind(this));
    await this.ctx.storage.setAlarm(Date.now() + KEEP_ALIVE_MS);
    return server;
  }

  private restart(): void {
    this.ctx.abort("The Go server stopped");
  }
}

function watch(server: GoServer): Response {
  const { 0: client, 1: socket } = new WebSocketPair();
  socket.accept();
  const stop = server.watch(
    function send(text) {
      socket.send(text);
    },
    function close(reason) {
      socket.close(TRY_AGAIN_LATER, reason);
    },
  );
  socket.addEventListener("close", stop, { once: true });
  return new Response(null, { status: 101, webSocket: client });
}
