import wasm from "../dist/server/hotaru.wasm";
import "../dist/server/wasm_exec.js";

type HeaderPairs = [string, string][];

/** apps/server/cmd/hotaru-worker が渡してくる関数 */
export type GoServer = {
  serve(
    isOtlp: boolean,
    method: string,
    url: string,
    headers: HeaderPairs,
    body: Uint8Array,
    done: (status: number, headers: HeaderPairs, body: Uint8Array) => void,
  ): void;
  /** 戻り値を呼ぶと止まる */
  watch(send: (text: string) => void, onClose: (reason: string) => void): () => void;
};

type GoRuntime = {
  argv: string[];
  env: Record<string, string>;
  importObject: WebAssembly.Imports;
  run(instance: WebAssembly.Instance): Promise<void>;
};

type GoGlobal = { Go: new () => GoRuntime; hotaru?: GoServer };

/** isolate の上限は 128 MB。WASM のコードと、増えたあと縮まないメモリの分を空けておく */
const GO_MEMORY_LIMIT = "64MiB";

/** Go のサーバーを起動する。止まったときは onExit を呼ぶ */
export async function startGoServer(
  args: readonly string[],
  onExit: () => void,
): Promise<GoServer> {
  const scope = globalThis as typeof globalThis & GoGlobal;
  const go = new scope.Go();
  go.argv = ["hotaru", ...args];
  go.env = { GOMEMLIMIT: GO_MEMORY_LIMIT };
  const instance = await WebAssembly.instantiate(wasm, go.importObject);
  // run は、Go が最初に待ちに入るまで戻らない。そのときには hotaru が置かれている
  void go.run(instance).finally(onExit);
  const server = scope.hotaru;
  delete scope.hotaru;
  if (server === undefined) {
    throw new Error("The Go server did not start. Its log says why.");
  }
  return server;
}
