#!/usr/bin/env node
// stdio MCP サーバを npx 経由で起動する薄いランチャー。
// Windows では npx が .cmd のため、クライアントから直接 spawn すると失敗することがある。
// node（実行ファイル）から起動し、Windows だけ shell 経由にすることで全 OS で同じ設定を使えるようにする。
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("usage: npx-launch.mjs <package@version> [args...]");
  process.exit(2);
}

const isWindows = process.platform === "win32";
const quote = (a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
const npxArgs = ["-y", ...args];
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
