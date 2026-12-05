#!/usr/bin/env node
// 開発中のプロジェクトに AGENTS.md などを置く。既存のファイルは上書きしない。
//
//   汎用:    node scripts/init-project.mjs [プロジェクトのパス]
//   pbl-app: node scripts/init-project.mjs [パス] --team <teams/ 内のフォルダ名> [--team-label <表記>]
//
// pbl-app（remote が mikawa-pbl/pbl-app-*）ではチーム単位で設定し、共通部分は編集しない。
import { existsSync, readFileSync, writeFileSync, appendFileSync, mkdirSync, lstatSync, readdirSync } from "node:fs";
import { join, dirname, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { detectRepo, git } from "./lib/repo.mjs";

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
      notes.push(`${rel} があります。Claude Code に AGENTS.md も読ませるには、${rel} に「@${agentsRel}」の1行を追記してください（このスクリプトは既存ファイルを変更しません）。`);
    }
  }
}

export function initGeneric(root) {
  const done = [];
  const notes = [];
  const agents = join(root, "AGENTS.md");
  if (existsSync(agents)) {
    notes.push("AGENTS.md は既にあるので変更しません。雛形の「必要な手順だけ読む」の表を参考に追記してください: " + join(agentRoot, "templates", "AGENTS.md"));
  } else {
    writeFileSync(agents, template("AGENTS.md"), { flag: "wx" });
    done.push("AGENTS.md を作成しました。<...> の部分をプロジェクトに合わせて書き換えてください。");
  }
  const snippet = template("gitignore.snippet").trim().split("\n");
  const ignoreLines = snippet.filter((l) => !l.startsWith("#"));
  const gitignore = join(root, ".gitignore");
  if (appendLines(gitignore, ignoreLines, snippet.filter((l) => l.startsWith("#")).join("\n"))) {
    done.push(".gitignore に .playwright-mcp/ を追記しました。");
  }
  checkClaudeMd(root, "AGENTS.md", notes);
  return { done, notes };
}

export function initPblApp(root, teamArg, teamLabel) {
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
    done.push(`teams/${team}/AGENTS.md を作成しました。<...> の部分をチームに合わせて書き換え、チームのブランチで commit してください。`);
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

  // 3. ローカルの除外設定（ルートの .gitignore は共通部分なので使わない）
  let exclude = git(root, "rev-parse", "--git-path", "info/exclude");
  if (!isAbsolute(exclude)) exclude = resolve(root, exclude);
  if (appendLines(exclude, ["/AGENTS.md", ".playwright-mcp/"], "# TechnoTUT/skills (pbl-app local)")) {
    done.push(".git/info/exclude に /AGENTS.md と .playwright-mcp/ を追加しました。");
  }
  git(root, "check-ignore", "-q", "--", "AGENTS.md"); // 除外が効いていなければ例外

  checkClaudeMd(root, `teams/${team}/AGENTS.md`, notes);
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
  console.log(`対象: ${repo.root}（${repo.slug ?? "remote なし"}、${repo.mode === "pbl-app" ? "pbl-app モード" : "汎用モード"}）`);
  if (repo.mode === "generic" && opt.team) console.log("汎用モードではチームを使わないので、--team は無視します。");
  const { done, notes } = repo.mode === "pbl-app" ? initPblApp(repo.root, opt.team, opt["team-label"]) : initGeneric(repo.root);
  for (const d of done) console.log(`- ${d}`);
  for (const n of notes) console.log(`! ${n}`);
  console.log("新しいエージェントのセッションをリポジトリのルートで開始してください。");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`中止しました: ${error.stderr?.toString().trim() || error.message}`);
    process.exit(1);
  }
}
