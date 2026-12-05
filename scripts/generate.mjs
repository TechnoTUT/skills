// servers.json → Claude Code プラグイン用の .mcp.json を生成する。
//   ルートの .mcp.json   … technotut プラグイン（全リポジトリ）: scope global
//   circle/.mcp.json     … technotut-circle プラグイン（TechnoTUT/* のみ）: scope technotut
// 版は書かないので、版の更新では再生成は要らない。サーバの追加・削除や args・URL の変更のときだけ実行する。
// --check: 生成結果がコミット済みのファイルと一致するかだけを確認する（CI 用）。
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDefinitions, globalServers, circleServers, SCOPE_DIRS } from "./lib/servers.mjs";
import { toClaudePlugin } from "./lib/targets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const servers = loadDefinitions(root);
const outputs = [
  [join(root, SCOPE_DIRS.global, ".mcp.json"), globalServers(servers)],
  [join(root, SCOPE_DIRS.technotut, ".mcp.json"), circleServers(servers)],
];
const check = process.argv.includes("--check");

let stale = false;
for (const [target, list] of outputs) {
  const content = JSON.stringify(toClaudePlugin(list), null, 2) + "\n";
  const rel = relative(root, target);
  if (check) {
    const current = existsSync(target) ? readFileSync(target, "utf8").replace(/\r\n/g, "\n") : "";
    if (current !== content) {
      console.error(`${rel} が servers.json と一致しません。npm run generate を実行します。`);
      stale = true;
    }
  } else {
    writeFileSync(target, content);
    console.log(`生成しました: ${rel}`);
  }
}
if (stale) process.exit(1);
if (check) console.log(".mcp.json は最新です。");
