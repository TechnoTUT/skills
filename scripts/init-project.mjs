#!/usr/bin/env node
// 開発中のプロジェクトに AGENTS.md などを置く。既存のファイルは上書きしない。
//
//   汎用:    node scripts/init-project.mjs [プロジェクトのパス]
//   pbl-app: node scripts/init-project.mjs [パス] --team <teams/ 内のフォルダ名> [--team-label <表記>]
//
// remote が TechnoTUT/* のときだけ、サークル固有のスキル・MCP（scope: technotut）をプロジェクト単位で入れる。
// pbl-app（remote が mikawa-pbl/pbl-app-*）ではチーム単位で設定し、共通部分は編集しない。
import { existsSync, readFileSync, writeFileSync, appendFileSync, mkdirSync, lstatSync, readdirSync, rmSync, cpSync } from "node:fs";
import { join, dirname, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { detectRepo, git } from "./lib/repo.mjs";
import { loadDefinitions, devServers, pblAppServers } from "./lib/servers.mjs";
import { projectTargets, entryFor, mergeFor } from "./lib/targets.mjs";
import { loadSecrets, claudeDenyRules, mergeDenySettings, mergePermissionRules } from "./lib/secrets.mjs";
import { loadPermissions, claudeAllowRules, claudeAskRules } from "./lib/permissions.mjs";
import { loadPlugins, mergePluginSettings } from "./lib/plugins.mjs";

const agentRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const template = (name) => readFileSync(join(agentRoot, "templates", name), "utf8");

export function fill(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** 行単位で含まれていなければ追記する。戻り値: 追記したか。 */
function appendLines(file, lines, header) {
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  const have = new Set(before.split(/\r?\n/).map((l) => l.trim()));
  const missing = lines.filter((l) => !have.has(l));
  if (!missing.length) return false;
  mkdirSync(dirname(file), { recursive: true });
  const sep = before && !before.endsWith("\n") ? "\n" : "";
  appendFileSync(file, `${sep}${before ? "\n" : ""}${header ? header + "\n" : ""}${missing.join("\n")}\n`);
  return true;
}

function isTracked(root, rel) {
  return git(root, "ls-files", "--", rel) !== "";
}

/** CLAUDE.md があると Claude Code は AGENTS.md より優先して読むので、取り込まれているか確かめる。 */
function checkClaudeMd(dir, agentsRel, notes) {
  for (const rel of ["CLAUDE.md", ".claude/CLAUDE.md"]) {
    const file = join(dir, rel);
    if (existsSync(file) && !readFileSync(file, "utf8").includes(`@${agentsRel}`)) {
      notes.push(`${rel} があります。Claude Code に AGENTS.md も読ませるには、${rel} に「@${agentsRel}」の1行を追記します（このスクリプトは既存ファイルを変更しません）。`);
    }
  }
}

export function initGeneric(root) {
  const done = [];
  const notes = [];
  const agents = join(root, "AGENTS.md");
  if (existsSync(agents)) {
    notes.push("AGENTS.md は既にあるので変更しません。雛形の「必要な手順だけ読む」の表を参考に追記します: " + join(agentRoot, "templates", "AGENTS.md"));
  } else {
    writeFileSync(agents, template("AGENTS.md"), { flag: "wx" });
    done.push("AGENTS.md を作成しました。<...> の部分はプロジェクトに合わせて書き換えます。");
  }
  const snippet = template("gitignore.snippet").trim().split("\n");
  const ignoreLines = snippet.filter((l) => !l.startsWith("#"));
  const gitignore = join(root, ".gitignore");
  if (appendLines(gitignore, ignoreLines, snippet.filter((l) => l.startsWith("#")).join("\n"))) {
    done.push(".gitignore に .playwright-mcp/ を追記しました。");
  }
  // シークレットを読ませない（Claude Code。commit すれば npm run setup をしていないメンバーにも効く）
  const settingsFile = join(root, ".claude", "settings.json");
  const before = existsSync(settingsFile) ? readFileSync(settingsFile, "utf8") : "";
  const denied = mergeDenySettings(before, claudeDenyRules(loadSecrets(agentRoot), "project"));
  if (denied !== before) done.push(`.claude/settings.json に、.env などのシークレットを読ませない設定を${before ? "追記" : "作成"}しました。`);
  // テスト・gh の読み取りなどを確認なしで実行させる（Claude Code。permissions.json）
  const after = withPermissions(denied, "generic");
  if (after !== denied) done.push(".claude/settings.json に、テストや gh の読み取りなどを確認なしで実行させる設定を追記しました。");
  if (after !== before) {
    mkdirSync(dirname(settingsFile), { recursive: true });
    writeFileSync(settingsFile, after);
  }
  // PR と issue のテンプレート（既存のものは上書きしない）
  const added = copyMissing(join(agentRoot, "templates", "github"), join(root, ".github"));
  if (added.length) done.push(`PR・issue のテンプレートを置きました: ${added.map((f) => `.github/${f}`).join(", ")}`);
  else if (existsSync(join(root, ".github", "PULL_REQUEST_TEMPLATE.md"))) notes.push(".github の PR テンプレートは既にあるので変更しません。");
  checkClaudeMd(root, "AGENTS.md", notes);
  return { done, notes };
}

/** src 以下のファイルを、dest に無いものだけコピーする。戻り値: コピーしたファイル（dest からの相対パス）。 */
function copyMissing(src, dest, rel = "") {
  const added = [];
  for (const entry of readdirSync(join(src, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      added.push(...copyMissing(src, dest, r));
    } else if (!existsSync(join(dest, ...r.split("/")))) {
      mkdirSync(dirname(join(dest, ...r.split("/"))), { recursive: true });
      cpSync(join(src, ...r.split("/")), join(dest, ...r.split("/")));
      added.push(r);
    }
  }
  return added;
}

const MARKER = ".technotut-skills"; // このリポジトリが置いたスキルの目印

/** TechnoTUT/* のリポジトリで有効にする Claude Code のプラグイン（共通の technotut と、scope: technotut のもの） */
export const devPlugins = (all = loadPlugins(agentRoot)) => all.filter((p) => p.scope === "technotut" || p.name === "technotut");

/**
 * TechnoTUT/* のリポジトリ用: サークル固有のプラグイン・MCP・スキルをプロジェクト単位で入れる（commit して共有する）。
 *   Claude Code: .claude/settings.json で technotut-dev（MCP・スキル）と cloudflare などのプラグインを有効にする
 *   他のツール: http の MCP をプロジェクトの設定に書き、スキルを .agents/skills/ にコピーする
 */
export function initDev(
  root,
  { servers = devServers(loadDefinitions(agentRoot)), skillsDir = join(agentRoot, "dev", "skills"), plugins = devPlugins() } = {},
) {
  const done = [];
  const notes = [];

  // Claude Code: マーケットプレイス（自動更新オン）とプラグイン
  const settingsFile = join(root, ".claude", "settings.json");
  const before = existsSync(settingsFile) ? readFileSync(settingsFile, "utf8") : "";
  // 旧名の technotut-circle@skills は取り除く（technotut-dev に改名した）
  const after = mergePluginSettings(mergePluginSettings(before, [{ id: "technotut-circle@skills", marketplace: "skills" }], { remove: true }), plugins);
  if (after !== before) {
    mkdirSync(dirname(settingsFile), { recursive: true });
    writeFileSync(settingsFile, after);
    done.push(`.claude/settings.json に Claude Code のプラグイン（${plugins.map((p) => p.id).join(", ")}）を自動更新つきで登録しました。`);
  }

  // 他のツール: http のサーバだけをプロジェクトの設定に書く（stdio はランチャーの場所が端末ごとに違うため、Claude Code のプラグインでだけ使う）
  const http = servers.filter((s) => s.type === "http");
  const stdio = servers.filter((s) => s.type === "stdio");
  if (http.length) {
    for (const target of projectTargets(root)) {
      const entries = Object.fromEntries(http.map((s) => [s.name, entryFor(target.tool, s)]));
      const prev = existsSync(target.file) ? readFileSync(target.file, "utf8") : "";
      const next = mergeFor(target.tool, prev, entries); // 管理対象の名前だけを書き換え、他の設定は残す
      if (next === prev) continue;
      mkdirSync(dirname(target.file), { recursive: true });
      writeFileSync(target.file, next);
      done.push(`${target.rel}（${target.label}）にサークル固有の MCP（${http.map((s) => s.name).join(", ")}）を${prev ? "追記" : "作成"}しました。`);
    }
    notes.push("Codex は信頼済みのプロジェクトでだけ .codex/config.toml を読みます。");
  }
  if (stdio.length) notes.push(`${stdio.map((s) => s.name).join(", ")} は Claude Code（technotut-dev プラグイン）でだけ使えます。`);

  // 他のツール: サークル固有のスキル（Claude Code はプラグインで入る）
  const skills = existsSync(skillsDir)
    ? readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(skillsDir, d.name, "SKILL.md"))).map((d) => d.name)
    : [];
  for (const name of skills) {
    const dest = join(root, ".agents", "skills", name);
    if (existsSync(dest) && !existsSync(join(dest, MARKER))) {
      notes.push(`.agents/skills/${name} に同名の別スキルがあるので変更しません。`);
      continue;
    }
    rmSync(dest, { recursive: true, force: true });
    cpSync(join(skillsDir, name), dest, { recursive: true });
    writeFileSync(join(dest, MARKER), "TechnoTUT/skills が管理しています。init-project を再実行すると更新されます。\n");
    done.push(`.agents/skills/${name} にサークル固有のスキルを置きました。`);
  }
  if (done.length) done.push("これらのファイルを commit すると、このリポジトリを使うメンバー全員に届きます。");
  return { done, notes };
}

/**
 * pbl-app 用の MCP（scope: pbl-app）。ルートの設定ファイルは共通部分なので、追跡されていないものにのみ書き、
 * .git/info/exclude でローカル専用にする。args の {project} はプロジェクトの絶対パスに置換する。
 */
export const pblAppMcpTargets = (root) => [
  { tool: "claude", label: "Claude Code", rel: ".mcp.json", file: join(root, ".mcp.json") },
  ...projectTargets(root),
];

function initPblAppMcp(root, servers, done, notes) {
  if (!servers.length) return [];
  const resolved = servers.map((s) => ({ ...s, args: s.args.map((a) => a.replaceAll("{project}", root)) }));
  const written = [];
  for (const target of pblAppMcpTargets(root)) {
    if (isTracked(root, target.rel)) {
      notes.push(`${target.rel} は Git で追跡されている共通部分なので、${target.label} の MCP は追加しません。`);
      continue;
    }
    written.push(`/${target.rel}`);
    const entries = Object.fromEntries(resolved.map((s) => [s.name, entryFor(target.tool, s)]));
    const prev = existsSync(target.file) ? readFileSync(target.file, "utf8") : "";
    const next = mergeFor(target.tool, prev, entries);
    if (next === prev) continue;
    mkdirSync(dirname(target.file), { recursive: true });
    writeFileSync(target.file, next);
    done.push(`${target.rel}（${target.label}、ローカル専用）に pbl-app 用の MCP（${servers.map((s) => s.name).join(", ")}）を${prev ? "追記" : "作成"}しました。`);
  }
  notes.push("pbl-app 用の MCP は uv で起動します。Claude Code では初回にプロジェクトの .mcp.json の承認を求められます。");
  return written;
}

/** permissions.json の allow と ask を settings.json の文字列にマージする */
function withPermissions(text, mode) {
  const permissions = loadPermissions(agentRoot);
  return mergePermissionRules(mergePermissionRules(text, "allow", claudeAllowRules(permissions, mode)), "ask", claudeAskRules(permissions));
}

/** pbl-app 用: permissions.allow・ask を .claude/settings.local.json（各自の環境だけに効く）に書く。戻り値: 除外に足すパス。 */
function initPblAppPermissions(root, done, notes) {
  const rel = ".claude/settings.local.json";
  if (isTracked(root, rel)) {
    notes.push(`${rel} は Git で追跡されている共通部分なので、確認なしで実行させる設定は追加しません。`);
    return [];
  }
  const file = join(root, ".claude", "settings.local.json");
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  const after = withPermissions(before, "pbl-app");
  if (after !== before) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, after);
    done.push(`${rel}（ローカル専用）に、テストや gh の読み取りなどを確認なしで実行させる設定を${before ? "追記" : "作成"}しました。`);
  }
  return [`/${rel}`];
}

export function initPblApp(root, teamArg, teamLabel, { servers = pblAppServers(loadDefinitions(agentRoot)) } = {}) {
  const done = [];
  const notes = [];
  if (!teamArg) throw new Error("pbl-app では --team <teams/ 内のフォルダ名> が必要です。");
  const teamsDir = join(root, "teams");
  const teams = existsSync(teamsDir) ? readdirSync(teamsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
  const team = teams.find((t) => t.toLowerCase() === teamArg.toLowerCase());
  if (!team) throw new Error(`teams/${teamArg}/ がありません。既存のチーム: ${teams.join(", ") || "なし"}`);
  const label = teamLabel || team;
  const vars = { team, Team: label };

  // 1. チームの AGENTS.md（正本。チームで commit する）
  const teamAgents = join(teamsDir, team, "AGENTS.md");
  if (existsSync(teamAgents)) {
    done.push(`teams/${team}/AGENTS.md は既にあるので変更しません。`);
  } else {
    writeFileSync(teamAgents, fill(template("pbl-app/team-AGENTS.md"), vars), { flag: "wx" });
    done.push(`teams/${team}/AGENTS.md を作成しました。<...> の部分はチームに合わせて書き換え、チームのブランチで commit します。`);
  }

  // 2. ルートの AGENTS.md（ローカル専用の案内。InvTechno の setup_agent.py と同じ安全設計）
  const rootAgents = join(root, "AGENTS.md");
  if (isTracked(root, "AGENTS.md")) throw new Error("ルートの AGENTS.md が Git で追跡されています。共通部分なので変更しません。");
  if (existsSync(rootAgents) && lstatSync(rootAgents).isSymbolicLink()) throw new Error("ルートの AGENTS.md がシンボリックリンクなので変更しません。");
  const pointer = fill(template("pbl-app/root-AGENTS.local.md"), vars);
  if (existsSync(rootAgents)) {
    const current = readFileSync(rootAgents, "utf8");
    if (current !== pointer && current.includes(`teams/${team}/AGENTS.md`)) {
      done.push(`ルートの AGENTS.md は既に teams/${team}/AGENTS.md を案内しているので、そのまま使います。`);
    } else if (current !== pointer) {
      throw new Error(`ルートに内容の違う AGENTS.md があるので、そのまま残して止めます。\n--- 期待する内容 ---\n${pointer}`);
    } else {
      done.push("ルートの AGENTS.md（ローカル案内）は設定済みです。");
    }
  } else {
    writeFileSync(rootAgents, pointer, { flag: "wx" });
    done.push(`ルートに teams/${team}/AGENTS.md への案内（ローカル専用）を作成しました。`);
  }

  // 3. pbl-app 用の MCP（ローカル専用）
  const mcpFiles = initPblAppMcp(root, servers, done, notes);

  // 4. 確認なしで実行させるコマンド（ローカル専用。ルートの .claude/settings.json は共通部分なので使わない）
  const localSettings = initPblAppPermissions(root, done, notes);

  // 5. ローカルの除外設定（ルートの .gitignore は共通部分なので使わない）
  let exclude = git(root, "rev-parse", "--git-path", "info/exclude");
  if (!isAbsolute(exclude)) exclude = resolve(root, exclude);
  const excluded = ["/AGENTS.md", ".playwright-mcp/", ...mcpFiles, ...localSettings];
  if (appendLines(exclude, excluded, "# TechnoTUT/skills (pbl-app local)")) {
    done.push(`.git/info/exclude に ${excluded.join("・")} を追加しました。`);
  }
  git(root, "check-ignore", "-q", "--", "AGENTS.md"); // 除外が効いていなければ例外

  checkClaudeMd(root, `teams/${team}/AGENTS.md`, notes);
  notes.push("pbl-app のルートの .claude/ は共通部分なので、シークレットの読み取り禁止は各自の npm run setup（ユーザー全体の設定）で入れます。");
  return { done, notes };
}

function main() {
  const { values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      team: { type: "string" },
      "team-label": { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (opt.help) {
    console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 7).join("\n").replace(/^\/\/ ?/gm, ""));
    return;
  }
  const repo = detectRepo(resolve(positionals[0] ?? process.cwd()));
  if (resolve(repo.root) === resolve(agentRoot)) {
    // ここのルートの .mcp.json はプラグインとして全ユーザーに配る設定なので、サークル固有のものを混ぜない
    throw new Error("TechnoTUT/skills 自身には実行できません。開発中のプロジェクトのパスを指定します。");
  }
  const label = { "pbl-app": "pbl-app モード", technotut: "TechnoTUT モード（サークル固有のスキル・MCP を有効化）", generic: "汎用モード" }[repo.mode];
  console.log(`対象: ${repo.root}（${repo.slug ?? "remote なし"}、${label}）`);
  if (repo.mode !== "pbl-app" && opt.team) console.log("チームを使うのは pbl-app だけなので、--team は無視します。");
  let result;
  if (repo.mode === "pbl-app") result = initPblApp(repo.root, opt.team, opt["team-label"]);
  else {
    result = initGeneric(repo.root);
    if (repo.mode === "technotut") {
      const dev = initDev(repo.root);
      result = { done: [...result.done, ...dev.done], notes: [...result.notes, ...dev.notes] };
    }
  }
  const { done, notes } = result;
  for (const d of done) console.log(`- ${d}`);
  for (const n of notes) console.log(`! ${n}`);
  console.log("次に、リポジトリのルートで新しいエージェントのセッションを開始します。");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`中止しました: ${error.stderr?.toString().trim() || error.message}`);
    process.exit(1);
  }
}
