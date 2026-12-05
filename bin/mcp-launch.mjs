#!/usr/bin/env node
// stdio MCP サーバの起動: node bin/mcp-launch.mjs <servers.json のサーバ名>
//
// - パッケージの版と引数は、起動のたびに servers.json と package.json から読む。
//   そのため各ツールの設定には版を書かずに済み、main を取り込む（プラグインの自動更新・git pull）だけで新しい版に追従する。
// - Windows では npx が .cmd のため、クライアントから直接 spawn すると失敗することがある。
//   node（実行ファイル）から起動し、Windows だけ shell 経由にすることで全 OS で同じ設定を使えるようにする。
import { spawn } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDefinitions } from "../scripts/lib/servers.mjs";

const [name, ...extra] = process.argv.slice(2);
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const server = loadDefinitions(repoRoot).find((s) => s.name === name && s.type === "stdio");
if (!server) {
  console.error(`servers.json に stdio サーバ "${name ?? ""}" がありません。`);
  process.exit(2);
}

const isWindows = process.platform === "win32";
const quote = (a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
const npxArgs = ["-y", server.package, ...server.args, ...extra];
const child = isWindows
  ? spawn(["npx", ...npxArgs.map(quote)].join(" "), { stdio: "inherit", shell: true })
  : spawn("npx", npxArgs, { stdio: "inherit" });

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("error", (error) => {
  console.error(`npx の起動に失敗しました: ${error.message}`);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
