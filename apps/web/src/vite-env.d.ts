/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** サーバーモードの接続先。省略時は同じオリジンの /ws。 */
  readonly VITE_SERVER_URL?: string;
}
