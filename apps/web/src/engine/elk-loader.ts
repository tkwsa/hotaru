import type { ELK } from "elkjs/lib/elk.bundled.js";

let elkInstance: Promise<ELK> | undefined;

/** ELK は 1 MB を超えるため、最初のレイアウト時に読み込んで初期表示のバンドルから外す。 */
export function loadElk(): Promise<ELK> {
  elkInstance ??= import("elkjs/lib/elk.bundled.js").then(
    function createElk({ default: Elk }) {
      return new Elk();
    },
    function forgetFailure(error: Error) {
      // 次に配置するときに、読み込みからやり直す
      elkInstance = undefined;
      throw error;
    },
  );
  return elkInstance;
}
