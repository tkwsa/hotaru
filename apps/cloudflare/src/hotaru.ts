import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env.ts";
import { type GoServer, startGoServer } from "./go-server.ts";
import { askGo } from "./request.ts";
import { serverArgs } from "./server-args.ts";
import { watch } from "./watch.ts";

/** 何も来ないと Durable Object は片付けられ、メモリの履歴が消える。それより短い間隔で起こす */
const KEEP_ALIVE_MS = 30_000;

const HEALTH_URL = "http://localhost/healthz";

/** Go のサーバーを 1 つだけ動かす。履歴はそのメモリにある */
export class Hotaru extends DurableObject<Env> {
  private server: Promise<GoServer> | undefined;

  override async fetch(request: Request): Promise<Response> {
    const server = await this.start();
    return new URL(request.url).pathname === "/ws"
      ? watch(server, request)
      : this.ask(server, request);
  }

  override async alarm(): Promise<void> {
    // 先に次を決めておく。起動に失敗しても、また試せる
    await this.wakeLater();
    await this.ask(await this.start(), new Request(HEALTH_URL));
  }

  /** 答えないのは Go が壊れたときなので、作り直す */
  private async ask(server: GoServer, request: Request): Promise<Response> {
    try {
      return await askGo(server, request);
    } catch (error) {
      this.restart(error);
      throw error;
    }
  }

  private start(): Promise<GoServer> {
    this.server ??= this.boot();
    return this.server;
  }

  private async boot(): Promise<GoServer> {
    try {
      await this.wakeLater();
      return await startGoServer(serverArgs(this.env), this.restart.bind(this, "exited"));
    } catch (error) {
      this.restart(error);
      throw error;
    }
  }

  private wakeLater(): Promise<void> {
    return this.ctx.storage.setAlarm(Date.now() + KEEP_ALIVE_MS);
  }

  /** この Durable Object を捨てる。次のリクエストで新しく始まる */
  private restart(reason: unknown): void {
    console.error("The Go server stopped, so hotaru starts over", reason);
    this.ctx.abort("The Go server stopped");
  }
}
