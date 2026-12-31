// 配布する実行ファイルが、単体で画面を出せるかを確かめる。
//   node tools/release/smoke-test.mjs <hotaru> <version>
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const [binary, version] = process.argv.slice(2);
const origin = "http://localhost:18080";

function expect(ok, message) {
  if (!ok) {
    throw new Error(message);
  }
}

async function waitUntilUp() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      await fetch(`${origin}/healthz`);
      return;
    } catch {
      await sleep(100);
    }
  }
  throw new Error("hotaru did not start");
}

async function checkWebUi() {
  const page = await (await fetch(origin)).text();
  const script = page.match(/src="([^"]+[.]js)"/)?.[1];
  expect(script, "the page loads no script");
  for (const path of [script, "/licenses-web.md", "/licenses-server.txt"]) {
    const { status } = await fetch(new URL(path, origin));
    expect(status === 200, `GET ${path} = ${status}`);
  }
}

const printed = execFileSync(binary, ["-version"], { encoding: "utf8" }).trim();
expect(printed === version, `-version printed ${printed}, want ${version}`);

const args = ["-addr", "localhost:18080", "-otlp-addr", "localhost:14319", "-demo"];
const server = spawn(binary, args, { stdio: "inherit" });
try {
  await waitUntilUp();
  await checkWebUi();
} finally {
  server.kill();
}
