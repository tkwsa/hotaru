import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const INCLUDE = /<!--\s*include:\s*([\w./-]+)\s*-->/g;

/**
 * index.html の `<!-- include: partials/x.html -->` を、そのファイルの中身に置き換える。
 * 1 ファイル 100 行の制限に収めるため、LP の節を partials/ に分けている
 */
function htmlIncludes(): Plugin {
  return {
    name: "hotaru-html-includes",
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        return html.replace(INCLUDE, function readPartial(_comment, path: string) {
          const file = resolve(import.meta.dirname, path);
          context.server?.watcher.add(file);
          return readFileSync(file, "utf8");
        });
      },
    },
  };
}

export default defineConfig({
  plugins: [htmlIncludes()],
});
