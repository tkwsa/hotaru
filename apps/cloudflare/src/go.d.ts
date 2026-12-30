declare module "*/hotaru.wasm" {
  const module: WebAssembly.Module;
  export default module;
}

/** Go に付いてくる、WASM を動かすためのファイル。読み込むと globalThis.Go ができる */
declare module "*/wasm_exec.js";
