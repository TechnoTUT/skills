#!/usr/bin/env node
// ユーザー全体（全リポジトリ）の設定を入れる。サークル固有のものは init-project が TechnoTUT のリポジトリにだけ入れる。
//   Claude Code: プラグイン（technotut・yomiyasu・言語サーバー。自動更新オン）と、シークレットの読み取り禁止
//   言語サーバー: rust-analyzer・gopls・typescript-language-server・pyright（Claude Code の LSP プラグイン用）
//   Copilot / Codex / Antigravity: MCP サーバ・スキル・シークレットの読み取り禁止
//   astryx: CLI とスキル
//
//   node scripts/install.mjs [--tools copilot,codex,antigravity] [--dry-run] [--uninstall]
//                            [--skip-plugins] [--skip-skills] [--skip-secrets] [--skip-astryx] [--skip-lsp] [--home <dir>]
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync, rmSync, readdirSync, statSync, accessSync, constants } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { loadDefinitions, globalServers } from "./lib/servers.mjs";
import { TOOLS, userPaths, entryFor, mergeFor } from "./lib/targets.mjs";
import { loadSecrets, claudeDenyRules, antigravityDenyRules, mergeDenySettings } from "./lib/secrets.mjs";
import { loadPlugins, mergePluginSettings } from "./lib/plugins.mjs";
import { loadExternalSkills, renameSkill } from "./lib/external-skills.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const MARKER = ".technotut-skills"; // このリポジトリが置いたスキルの目印

const { values: opt } = parseArgs({
  options: {
    tools: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    uninstall: { type: "boolean", default: false },
    "skip-skills": { type: "boolean", default: false },
    "skip-plugins": { type: "boolean", default: false },
    "skip-astryx": { type: "boolean", default: false },
    "skip-secrets": { type: "boolean", default: false },
    "skip-lsp": { type: "boolean", default: false },
    home: { type: "string" },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (opt.help) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 9).join("\n").replace(/^\/\/ ?/gm, ""));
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
  // 同じ実行で同じファイルを2回書き換えても、バックアップは書き換える前の内容のまま残す
  if (before !== null && !existsSync(`${file}.bak-${stamp}`)) copyFileSync(file, `${file}.bak-${stamp}`);
  writeFileSync(file, content);
}

const shell = process.platform === "win32";
const run = (cmd, args, { quiet = false } = {}) => spawnSync(cmd, args, { stdio: quiet ? "ignore" : "inherit", shell });
const hasCommand = (cmd, args = ["--version"]) => run(cmd, args, { quiet: true }).status === 0;
const globalPlugins = loadPlugins(repoRoot, "global");
const externalSkills = loadExternalSkills(repoRoot);
const localPrefix = join(home, ".local");
const localBin = join(localPrefix, "bin");

// 0. Claude Code のプラグイン（全リポジトリ）。自動更新は settings.json の extraKnownMarketplaces で有効にする
//    `claude plugin marketplace add` は settings.json の登録を autoUpdate 抜きで書き直すため、
//    CLI を先に実行し、登録済みのものには実行しない。そのあとで settings.json に autoUpdate を書く（2回目以降は変化しない）。
if (!opt["skip-plugins"] && existsSync(paths.claude.detect)) {
  console.log(`\n[Claude Code] プラグイン（${globalPlugins.map((p) => p.id).join(", ")}）`);
  // 設定だけではマーケットプレイスの取得とインストールが行われないので、CLI でも実行する
  if (!opt.home && hasCommand("claude")) {
    const listJson = (args) => {
      const r = spawnSync("claude", [...args, "--json"], { encoding: "utf8", shell });
      try {
        return r.status === 0 ? JSON.parse(r.stdout) : [];
      } catch {
        return [];
      }
    };
    const marketplaces = new Set(listJson(["plugin", "marketplace", "list"]).map((m) => m.name));
    const installed = new Set(listJson(["plugin", "list"]).filter((p) => p.scope === "user").map((p) => p.id));
    for (const p of globalPlugins) {
      const steps = opt.uninstall
        ? installed.has(p.id) ? [["plugin", "uninstall", p.id]] : []
        : [
            ...(marketplaces.has(p.marketplace) ? [] : [["plugin", "marketplace", "add", p.repo]]),
            ...(installed.has(p.id) ? [] : [["plugin", "install", p.id]]),
          ];
      if (!steps.length) console.log(`  導入済み: ${p.id}`);
      for (const args of steps) {
        log(`  claude ${args.join(" ")}`);
        if (!dry && run("claude", args, { quiet: true }).status !== 0) console.warn(`  失敗しました: claude ${args.join(" ")}`);
      }
    }
  } else if (!opt.home) {
    console.log("  claude コマンドが見つからないので、設定だけを書きました。Claude Code の次の起動時に導入されます。");
  }
  try {
    const before = existsSync(paths.claude.settings) ? readFileSync(paths.claude.settings, "utf8") : "";
    writeWithBackup(paths.claude.settings, mergePluginSettings(before, globalPlugins, { remove: opt.uninstall }));
  } catch (error) {
    console.error(`  読み込めないため変更しません: ${paths.claude.settings}\n  ${error.message}`);
    process.exitCode = 1;
  }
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

/** コピー元 src とコピー先 dest の中身が同じか（.git と目印のファイルは比べない）。 */
function sameTree(src, dest) {
  const list = (dir) => readdirSync(dir, { withFileTypes: true }).filter((d) => d.name !== ".git" && d.name !== MARKER).map((d) => d.name).sort();
  const a = list(src);
  const b = list(dest);
  if (a.join("\0") !== b.join("\0")) return false;
  return a.every((name) => {
    const [x, y] = [join(src, name), join(dest, name)];
    const [sx, sy] = [statSync(x), statSync(y)];
    if (sx.isDirectory() || sy.isDirectory()) return sx.isDirectory() && sy.isDirectory() && sameTree(x, y);
    return sx.size === sy.size && readFileSync(x).equals(readFileSync(y));
  });
}

// 3. スキル
//    Codex（~/.agents/skills）・Antigravity（~/.gemini/config/skills）: このリポジトリの skills/、
//      plugins.json で skills を指定した外部プラグイン、external-skills.json の外部スキル
//    Claude Code（~/.claude/skills）: external-skills.json の外部スキルのみ（skills/ はプラグインで配信する）
if (!opt["skip-skills"]) {
  const toolDirs = [...new Set(tools.map((t) => paths[t].skills).filter(Boolean))];
  const claudeDir = existsSync(paths.claude.detect) ? paths.claude.skills : null;
  const listSkills = (base) => readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => ({ name: d.name, src: join(base, d.name) }));
  const skills = toolDirs.length ? listSkills(join(repoRoot, "skills")) : [];
  for (const p of toolDirs.length && !opt.uninstall ? globalPlugins.filter((x) => x.skills) : []) {
    const cache = join(home, ".cache", "technotut-skills", p.name);
    const ok = existsSync(join(cache, ".git"))
      ? run("git", ["-C", cache, "pull", "-q", "--ff-only"], { quiet: true }).status === 0
      : run("git", ["clone", "-q", "--depth", "1", `https://github.com/${p.repo}.git`, cache], { quiet: true }).status === 0;
    if (ok && existsSync(join(cache, p.skills))) skills.push(...listSkills(join(cache, p.skills)));
    else console.warn(`\n${p.repo} を取得できなかったので、${p.name} のスキルは入れません。`);
  }
  for (const p of opt.uninstall ? globalPlugins.filter((x) => x.skills) : []) skills.push({ name: p.name, src: null });
  const external = !toolDirs.length && !claudeDir ? [] : opt.uninstall ? externalSkills.map((e) => ({ name: e.name, src: null })) : externalSkills.map(fetchExternalSkill).filter(Boolean);
  for (const dir of toolDirs) syncSkills(dir, [...skills, ...external]);
  if (claudeDir && external.length) syncSkills(claudeDir, external);
}

/** 外部スキルを ref の版で取得し、name をフォルダ名に合わせたものを返す（失敗時は null）。 */
function fetchExternalSkill(e) {
  const cache = join(home, ".cache", "technotut-skills", "external", e.repo.replace("/", "__"));
  const git = (args) => run("git", ["-C", cache, ...args], { quiet: true }).status === 0;
  const fail = () => (console.warn(`\n${e.repo} を取得できなかったので、${e.name} のスキルは入れません。`), null);
  if (!existsSync(join(cache, ".git"))) {
    // blob を必要な分のみ取得する partial clone。チェックアウトは対象のフォルダのみ
    if (run("git", ["clone", "-q", "--filter=blob:none", "--no-checkout", `https://github.com/${e.repo}.git`, cache], { quiet: true }).status !== 0) return fail();
  }
  if (!git(["cat-file", "-e", `${e.ref}^{commit}`]) && !git(["fetch", "-q", "origin"])) return fail();
  rmSync(join(cache, e.path), { recursive: true, force: true });
  if (!git(["checkout", "-q", e.ref, "--", e.path])) return fail();
  const prepared = join(home, ".cache", "technotut-skills", "prepared", e.name);
  rmSync(prepared, { recursive: true, force: true });
  cpSync(join(cache, e.path), prepared, { recursive: true });
  const skillFile = join(prepared, "SKILL.md");
  if (existsSync(skillFile)) writeFileSync(skillFile, renameSkill(readFileSync(skillFile, "utf8"), e.name));
  return { name: e.name, src: prepared };
}

/** スキルをフォルダ dir に配置する。--uninstall のときと src が null のものは削除する。目印のない同名のスキルには触れない。 */
function syncSkills(dir, skills) {
  console.log(`\nスキル → ${dir}`);
  for (const { name, src } of skills) {
    const dest = join(dir, name);
    if (existsSync(dest) && !existsSync(join(dest, MARKER))) {
      console.log(`  スキップ（同名の別スキルがあります）: ${dest}`);
      continue;
    }
    if (opt.uninstall || !src) {
      if (existsSync(dest)) {
        log(`  削除: ${dest}`);
        if (!dry) rmSync(dest, { recursive: true, force: true });
      }
      continue;
    }
    if (existsSync(dest) && sameTree(src, dest)) {
      console.log(`  変更なし: ${dest}`);
      continue;
    }
    log(`  ${existsSync(dest) ? "更新" : "追加"}: ${dest}`);
    if (dry) continue;
    rmSync(dest, { recursive: true, force: true });
    cpSync(src, dest, { recursive: true, filter: (f) => !f.split(/[\\/]/).includes(".git") });
    writeFileSync(join(dest, MARKER), "TechnoTUT/skills が管理しています。npm run setup で更新されます。\n");
  }
}

// 4. astryx（CLI + ユーザー単位のスキル）
if (!opt["skip-astryx"] && !opt.uninstall) {
  console.log("\nastryx");
  let astryx = hasCommand("astryx") ? "astryx" : !shell && existsSync(join(localBin, "astryx")) ? join(localBin, "astryx") : null;
  if (astryx) console.log("  CLI は導入済みです。");
  else astryx = npmGlobalInstall(["@astryxdesign/cli"], "astryx");
  log("  astryx init --user（~/.agents/skills/astryx とリンクを作成・更新）");
  if (!dry && astryx && !opt.home && run(astryx, ["init", "--user"]).status !== 0) {
    console.error("  astryx init --user に失敗しました。");
    process.exitCode = 1;
  }
}

// 5. 言語サーバー（Claude Code の LSP プラグインが PATH から起動する本体）
//    Rust と Go は、ツールチェーンが導入済みの場合のみ導入する。未導入なら案内のみを表示する。
if (!opt["skip-lsp"] && !opt["skip-plugins"] && !opt.uninstall && !opt.home && existsSync(paths.claude.detect)) {
  console.log("\n[Claude Code] 言語サーバー");
  const goBin = hasCommand("go", ["version"]) ? join(spawnSync("go", ["env", "GOPATH"], { encoding: "utf8", shell }).stdout?.trim() ?? "", "bin") : null;
  for (const p of globalPlugins.filter((x) => x.lsp)) {
    const bin = p.lsp;
    // pyright-langserver は --version に対応しないため、同じパッケージの pyright で確認する
    const probe = { gopls: ["gopls", ["version"]], "pyright-langserver": ["pyright", ["--version"]] }[bin] ?? [bin, ["--version"]];
    if (hasCommand(...probe)) {
      console.log(`  導入済み: ${bin}`);
      continue;
    }
    // PATH にない導入先にある場合は、PATH の設定のみを案内する
    const offPath = [localBin, goBin].filter(Boolean).find((dir) => existsSync(join(dir, shell ? `${bin}.exe` : bin)) || existsSync(join(dir, `${bin}.cmd`)));
    if (offPath) {
      console.log(`  導入済み: ${bin}`);
      warnIfNotOnPath(offPath);
      continue;
    }
    if (bin === "typescript-language-server") {
      npmGlobalInstall(["typescript-language-server", "typescript"], bin);
    } else if (bin === "pyright-langserver") {
      npmGlobalInstall(["pyright"], bin);
    } else if (bin === "rust-analyzer") {
      if (!hasCommand("rustup")) {
        console.log("  rustup がないため省略: rust-analyzer。Rust を導入したあとに再実行します。");
        continue;
      }
      log("  rustup component add rust-analyzer");
      if (!dry && run("rustup", ["component", "add", "rust-analyzer"]).status !== 0) console.warn("  rust-analyzer を導入できませんでした。");
    } else if (bin === "gopls") {
      if (!goBin) {
        console.log("  go がないため省略: gopls。Go を導入したあとに再実行します。");
        continue;
      }
      log("  go install golang.org/x/tools/gopls@latest");
      if (!dry && run("go", ["install", "golang.org/x/tools/gopls@latest"]).status !== 0) {
        console.warn("  gopls を導入できませんでした。");
        continue;
      }
      if (goBin) warnIfNotOnPath(goBin);
    }
  }
}

/**
 * npm のパッケージをグローバルに導入し、起動に使うコマンドを返す（失敗時は null）。
 * グローバルの導入先に書き込めない（Linux・macOS で /usr/local など）ときは、sudo を使わずに ~/.local に入れる。
 */
function npmGlobalInstall(pkgs, bin) {
  const args = ["i", "-g", ...pkgs];
  if (!shell && !globalPrefixWritable()) args.push("--prefix", localPrefix);
  log(`  npm ${args.join(" ")}`);
  if (dry) return bin;
  if (run("npm", args).status !== 0) {
    console.error(`  ${bin} を導入できませんでした。手動で npm ${args.join(" ")} を実行します。`);
    process.exitCode = 1;
    return null;
  }
  if (!args.includes("--prefix")) return bin;
  warnIfNotOnPath(localBin);
  return join(localBin, bin);
}

function warnIfNotOnPath(dir) {
  const sep = shell ? ";" : ":";
  if (!(process.env.PATH ?? "").split(sep).includes(dir)) {
    console.warn(`  ${dir} が PATH にありません。シェルの設定で PATH に追加します。例: export PATH="${dir}:$PATH"`);
  }
}

/** npm のグローバルの導入先（<prefix>/lib/node_modules）に書き込めるか。 */
function globalPrefixWritable() {
  const r = spawnSync("npm", ["prefix", "-g"], { encoding: "utf8", shell });
  if (r.status !== 0) return true; // 分からなければ通常どおり入れてみる
  const prefix = r.stdout.trim();
  for (const dir of [join(prefix, "lib", "node_modules"), join(prefix, "lib"), prefix]) {
    if (!existsSync(dir)) continue;
    try {
      accessSync(dir, constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

console.log(
  dry
    ? "\n--dry-run のため何も書き込んでいません。"
    : "\n完了しました。次に各ツールを再起動します。このリポジトリを移動した場合は、もう一度実行します（Playwright の起動パスが変わるため）。",
);
