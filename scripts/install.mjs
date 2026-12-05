#!/usr/bin/env node
// Claude Code 以外のツール（Copilot / Codex / Antigravity）に、MCP サーバ・共通スキル・astryx を入れる。
// Claude Code の MCP・スキルはプラグインで入るので、ここでは扱わない（シークレットの読み取り禁止だけはここで入れる）。
//
//   node scripts/install.mjs [--tools copilot,codex,antigravity] [--dry-run] [--uninstall]
//                            [--skip-skills] [--skip-secrets] [--skip-astryx] [--home <dir>]
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync, rmSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { loadDefinitions, globalServers } from "./lib/servers.mjs";
import { TOOLS, userPaths, entryFor, mergeFor } from "./lib/targets.mjs";
import { loadSecrets, claudeDenyRules, antigravityDenyRules, mergeDenySettings } from "./lib/secrets.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const MARKER = ".technotut-skills"; // このリポジトリが置いたスキルの目印

const { values: opt } = parseArgs({
  options: {
    tools: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    uninstall: { type: "boolean", default: false },
    "skip-skills": { type: "boolean", default: false },
    "skip-astryx": { type: "boolean", default: false },
    "skip-secrets": { type: "boolean", default: false },
    home: { type: "string" },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (opt.help) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 6).join("\n").replace(/^\/\/ ?/gm, ""));
  process.exit(0);
}

const home = opt.home ?? homedir();
const dry = opt["dry-run"];
const paths = userPaths(home, opt.home ? {} : process.env);
const servers = globalServers(loadDefinitions(repoRoot)); // サークル固有（scope: technotut）は init-project がプロジェクト単位で入れる
const launcher = join(repoRoot, "bin", "mcp-launch.mjs");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const log = (msg) => console.log(dry ? `[dry-run] ${msg}` : msg);

let tools;
if (opt.tools) {
  tools = opt.tools.split(",").map((t) => t.trim()).filter(Boolean);
  const unknown = tools.filter((t) => !TOOLS.includes(t));
  if (unknown.length) {
    console.error(`未対応のツール: ${unknown.join(", ")}（対応: ${TOOLS.join(", ")}）`);
    process.exit(2);
  }
} else {
  tools = TOOLS.filter((t) => existsSync(paths[t].detect));
  if (!tools.length) console.log("Copilot / Codex / Antigravity の設定フォルダが見つかりません。--tools で指定できます。");
}

function writeWithBackup(file, content) {
  const before = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (before === content) {
    console.log(`  変更なし: ${file}`);
    return;
  }
  log(`  ${before === null ? "作成" : "更新"}: ${file}`);
  if (dry) return;
  mkdirSync(dirname(file), { recursive: true });
  if (before !== null) copyFileSync(file, `${file}.bak-${stamp}`);
  writeFileSync(file, content);
}

// 1. MCP サーバ
for (const tool of tools) {
  console.log(`\n[${tool}] MCP サーバ`);
  const file = paths[tool].mcp;
  const entries = Object.fromEntries(servers.map((s) => [s.name, entryFor(tool, s, launcher)]));
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  let after;
  try {
    after = mergeFor(tool, before, entries, { remove: opt.uninstall });
  } catch (error) {
    console.error(`  読み込めないため変更しません: ${file}\n  ${error.message}`);
    process.exitCode = 1;
    continue;
  }
  writeWithBackup(file, after);
}

// 2. シークレット（.env・鍵・認証情報）を読ませない設定。対象は secrets.json
if (!opt["skip-secrets"]) {
  const secrets = loadSecrets(repoRoot);
  const targets = [];
  if (existsSync(paths.claude.detect)) targets.push(["Claude Code", paths.claude.settings, claudeDenyRules(secrets, "user")]);
  if (tools.includes("antigravity") && existsSync(dirname(paths.antigravity.settings))) {
    targets.push(["Antigravity CLI", paths.antigravity.settings, antigravityDenyRules(secrets, home)]);
  }
  for (const [label, file, rules] of targets) {
    console.log(`\n[${label}] シークレットの読み取り禁止（${rules.length} 件）`);
    const before = existsSync(file) ? readFileSync(file, "utf8") : "";
    try {
      writeWithBackup(file, mergeDenySettings(before, rules, { remove: opt.uninstall }));
    } catch (error) {
      console.error(`  読み込めないため変更しません: ${file}\n  ${error.message}`);
      process.exitCode = 1;
    }
  }
}

// 3. 共通スキル（Codex: ~/.agents/skills、Antigravity: ~/.gemini/config/skills）
if (!opt["skip-skills"]) {
  const skillDirs = [...new Set(tools.map((t) => paths[t].skills).filter(Boolean))];
  const skills = readdirSync(join(repoRoot, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const dir of skillDirs) {
    console.log(`\nスキル → ${dir}`);
    for (const name of skills) {
      const dest = join(dir, name);
      if (existsSync(dest) && !existsSync(join(dest, MARKER))) {
        console.log(`  スキップ（同名の別スキルがあります）: ${dest}`);
        continue;
      }
      if (opt.uninstall) {
        if (existsSync(dest)) {
          log(`  削除: ${dest}`);
          if (!dry) rmSync(dest, { recursive: true, force: true });
        }
        continue;
      }
      log(`  ${existsSync(dest) ? "更新" : "追加"}: ${dest}`);
      if (dry) continue;
      rmSync(dest, { recursive: true, force: true });
      cpSync(join(repoRoot, "skills", name), dest, { recursive: true });
      writeFileSync(join(dest, MARKER), "TechnoTUT/skills が管理しています。npm run setup で更新されます。\n");
    }
  }
}

// 4. astryx（CLI + ユーザー単位のスキル）
if (!opt["skip-astryx"] && !opt.uninstall) {
  console.log("\nastryx");
  const run = (cmd, args) => {
    const shell = process.platform === "win32";
    return spawnSync(cmd, args, { stdio: "inherit", shell });
  };
  const has = spawnSync("astryx", ["--version"], { stdio: "ignore", shell: process.platform === "win32" }).status === 0;
  if (!has) {
    log("  npm i -g @astryxdesign/cli");
    if (!dry && run("npm", ["i", "-g", "@astryxdesign/cli"]).status !== 0) {
      console.error("  astryx CLI を入れられませんでした。手動で npm i -g @astryxdesign/cli を実行してください。");
      process.exitCode = 1;
    }
  } else {
    console.log("  CLI は導入済みです。");
  }
  log("  astryx init --user（~/.agents/skills/astryx とリンクを作成・更新）");
  if (!dry && process.exitCode !== 1 && !opt.home && run("astryx", ["init", "--user"]).status !== 0) {
    console.error("  astryx init --user に失敗しました。");
    process.exitCode = 1;
  }
}

console.log(
  dry
    ? "\n--dry-run のため何も書き込んでいません。"
    : "\n完了しました。各ツールを再起動してください。このリポジトリを移動した場合は、もう一度実行してください（Playwright の起動パスが変わるため）。",
);
