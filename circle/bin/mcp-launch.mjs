#!/usr/bin/env node
// stdio MCP サーバの起動: node <dir>/bin/mcp-launch.mjs <npm パッケージ名> [引数...]
//
// - パッケージの版は、起動のたびに <dir>/package.json（devDependencies）から読む。
//   そのため各ツールの設定には版を書かずに済み、main を取り込む（プラグインの自動更新・git pull）だけで新しい版に追従する。
// - 引数の {root} は <dir>（このファイルの1つ上のフォルダ）に置き換える。設定ファイルの場所の指定に使う。
// - Windows では npx が .cmd のため、クライアントから直接 spawn すると失敗することがある。
//   node（実行ファイル）から起動し、Windows だけ shell 経由にすることで全 OS で同じ設定を使えるようにする。
//
// このファイルは bin/ と circle/bin/ に同じものを置く（npm run check が一致を確かめる）。外部のモジュールに依存しない。
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [name, ...rest] = process.argv.slice(2);
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const version = { ...pkg.dependencies, ...pkg.devDependencies }[name ?? ""];
if (!version) {
  console.error(`${join(root, "package.json")} に "${name ?? ""}" の版がありません。`);
  process.exit(2);
}
const args = rest.map((a) => a.replaceAll("{root}", root));

const isWindows = process.platform === "win32";
const quote = (a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
const npxArgs = ["-y", `${name}@${version}`, ...args];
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
