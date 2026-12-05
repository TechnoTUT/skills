// servers.json + package.json → Claude Code プラグイン用 .mcp.json を生成する。
// --check: 生成結果がコミット済みのファイルと一致するかだけを確認する（CI 用）。
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDefinitions, globalServers } from "./lib/servers.mjs";
import { toClaudePlugin } from "./lib/targets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, ".mcp.json");
const content = JSON.stringify(toClaudePlugin(globalServers(loadDefinitions(root))), null, 2) + "\n";

if (process.argv.includes("--check")) {
  const current = existsSync(target) ? readFileSync(target, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== content) {
    console.error(".mcp.json が servers.json / package.json と一致しません。npm run generate を実行してください。");
    process.exit(1);
  }
  console.log(".mcp.json は最新です。");
} else {
  writeFileSync(target, content);
  console.log(`生成しました: ${target}`);
}
