/** OTLP の送り先。これ以外は、画面を開く人が使う */
export function isOtlpPath(pathname: string): boolean {
  return pathname.startsWith("/v1/");
}

/** Go のサーバーが答えるもの。残りは画面のファイル */
export function isServerPath(pathname: string): boolean {
  return pathname === "/ws" || pathname === "/mcp" || pathname.startsWith("/api/");
}
