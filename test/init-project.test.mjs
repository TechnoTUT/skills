import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { initGeneric, initPblApp, initDev } from "../scripts/init-project.mjs";
import { parse } from "smol-toml";

const g = (cwd, ...a) => execFileSync("git", ["-C", cwd, ...a], { encoding: "utf8" }).trim();
function repo() {
  const dir = mkdtempSync(join(tmpdir(), "agent-init-"));
  g(dir, "init", "-q");
  return dir;
}

test("汎用: AGENTS.md と .gitignore を作り、2回目は何もしない", () => {
  const dir = repo();
  writeFileSync(join(dir, ".gitignore"), "dist/");
  const first = initGeneric(dir);
  assert.ok(existsSync(join(dir, "AGENTS.md")));
  assert.equal(readFileSync(join(dir, ".gitignore"), "utf8").split("\n").filter((l) => l === ".playwright-mcp/").length, 1);
  assert.match(readFileSync(join(dir, ".gitignore"), "utf8"), /^dist\/\n/);
  assert.equal(first.done.length, 5);
  assert.ok(existsSync(join(dir, ".github", "PULL_REQUEST_TEMPLATE.md")));
  assert.ok(existsSync(join(dir, ".github", "ISSUE_TEMPLATE", "1-bug-report.md")));
  const { deny, allow } = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8")).permissions;
  assert.ok(deny.includes("Read(**/.env)"));
  assert.ok(allow.includes("Bash(gh pr view *)"));
  assert.ok(JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8")).permissions.ask.includes("Bash(git commit --amend *)"));
  // pbl-app 用のルールは汎用には入れない
  assert.ok(!allow.includes("mcp__django__*"));
  const second = initGeneric(dir);
  assert.equal(second.done.length, 0);
});

test("汎用: 既存の AGENTS.md は変えず、CLAUDE.md があれば案内する", () => {
  const dir = repo();
  writeFileSync(join(dir, "AGENTS.md"), "mine\n");
  writeFileSync(join(dir, "CLAUDE.md"), "claude\n");
  mkdirSync(join(dir, ".github"));
  writeFileSync(join(dir, ".github", "PULL_REQUEST_TEMPLATE.md"), "my template\n");
  const r = initGeneric(dir);
  assert.equal(readFileSync(join(dir, ".github", "PULL_REQUEST_TEMPLATE.md"), "utf8"), "my template\n");
  assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), "mine\n");
  assert.equal(readFileSync(join(dir, "CLAUDE.md"), "utf8"), "claude\n");
  assert.ok(r.notes.some((n) => n.includes("@AGENTS.md")));
});

test("pbl-app: 既存のチーム AGENTS.md を変えず、ローカル案内と exclude だけ追加する", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "invtechno"), { recursive: true });
  writeFileSync(join(dir, "teams", "invtechno", "AGENTS.md"), "team rules\n");
  initPblApp(dir, "InvTechno", "InvTechno");
  assert.equal(readFileSync(join(dir, "teams", "invtechno", "AGENTS.md"), "utf8"), "team rules\n");
  assert.match(readFileSync(join(dir, "AGENTS.md"), "utf8"), /teams\/invtechno\/AGENTS\.md/);
  assert.equal(g(dir, "status", "--porcelain", "--untracked-files=all", "--", "AGENTS.md"), "");
  assert.ok(!existsSync(join(dir, ".gitignore")));
  const exclude = readFileSync(join(dir, ".git", "info", "exclude"), "utf8");
  initPblApp(dir, "invtechno", "InvTechno");
  assert.equal(readFileSync(join(dir, ".git", "info", "exclude"), "utf8"), exclude);
});

test("pbl-app: チームが無い・--team が無い・ルート AGENTS.md が追跡済み・内容が違う場合は止まる", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "alpha"), { recursive: true });
  assert.throws(() => initPblApp(dir, undefined), /--team/);
  assert.throws(() => initPblApp(dir, "beta"), /alpha/);
  writeFileSync(join(dir, "AGENTS.md"), "other\n");
  assert.throws(() => initPblApp(dir, "alpha"), /内容の違う/);
  assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), "other\n");
  g(dir, "add", "AGENTS.md");
  assert.throws(() => initPblApp(dir, "alpha"), /追跡/);
});

test("pbl-app: チーム AGENTS.md が無ければ雛形をチーム名入りで作る", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "alpha"), { recursive: true });
  initPblApp(dir, "alpha", "Alpha");
  const text = readFileSync(join(dir, "teams", "alpha", "AGENTS.md"), "utf8");
  assert.match(text, /^# Alpha の作業ルール/);
  assert.match(text, /Alpha\/mmdd-dev\/<user>/);
  assert.doesNotMatch(text, /\{\{/);
});

test("pbl-app: InvTechno の setup_agent.py が作った案内はそのまま使う", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "invtechno"), { recursive: true });
  writeFileSync(join(dir, "teams", "invtechno", "AGENTS.md"), "team\n");
  const legacy = "# InvTechno local instructions\n\nBefore starting work, read `teams/invtechno/AGENTS.md` and follow its instructions.\n";
  writeFileSync(join(dir, "AGENTS.md"), legacy);
  const r = initPblApp(dir, "invtechno", "InvTechno");
  assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), legacy);
  assert.ok(r.done.some((d) => d.includes("そのまま使います")));
});

const devOpts = (skillsDir) => ({
  servers: [
    { name: "technotut-network-docs", scope: "technotut", claude: true, type: "http", url: "https://network.technotut.net/mcp" },
    { name: "kubernetes", scope: "technotut", claude: true, type: "stdio", package: "kubernetes-mcp-server", version: "0.1.3", args: [] },
  ],
  skillsDir,
  plugins: [
    { name: "technotut", id: "technotut@skills", scope: "global", marketplace: "skills", repo: "TechnoTUT/skills" },
    { name: "cloudflare", id: "cloudflare@cloudflare", scope: "technotut", marketplace: "cloudflare", repo: "cloudflare/skills" },
  ],
});

test("TechnoTUT: プラグインを有効にし、他のツールには http の MCP とスキルを入れ、既存設定は残す", () => {
  const dir = repo();
  mkdirSync(join(dir, ".vscode"));
  writeFileSync(join(dir, ".vscode", "mcp.json"), JSON.stringify({ servers: { mine: { type: "http", url: "https://example.com" } } }));
  const skillsDir = mkdtempSync(join(tmpdir(), "dev-skills-"));
  mkdirSync(join(skillsDir, "net"));
  writeFileSync(join(skillsDir, "net", "SKILL.md"), "---\nname: net\ndescription: d\n---\n");
  const first = initDev(dir, devOpts(skillsDir));
  const settings = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
  assert.deepEqual(settings.enabledPlugins, { "technotut@skills": true, "cloudflare@cloudflare": true });
  assert.equal(settings.extraKnownMarketplaces.cloudflare.source.repo, "cloudflare/skills");
  assert.equal(settings.extraKnownMarketplaces.skills.autoUpdate, true);
  const vscode = JSON.parse(readFileSync(join(dir, ".vscode", "mcp.json"), "utf8")).servers;
  assert.equal(vscode.mine.url, "https://example.com");
  assert.deepEqual(vscode["technotut-network-docs"], { type: "http", url: "https://network.technotut.net/mcp" });
  assert.equal(vscode.kubernetes, undefined); // stdio は Claude Code のプラグインでだけ使う
  assert.ok(!existsSync(join(dir, ".mcp.json"))); // Claude Code はプラグインで入るので、ルートの .mcp.json は作らない
  assert.equal(parse(readFileSync(join(dir, ".codex", "config.toml"), "utf8")).mcp_servers["technotut-network-docs"].url, "https://network.technotut.net/mcp");
  assert.deepEqual(JSON.parse(readFileSync(join(dir, ".agents", "mcp_config.json"), "utf8")).mcpServers["technotut-network-docs"], { url: "https://network.technotut.net/mcp" });
  assert.ok(existsSync(join(dir, ".agents", "skills", "net", "SKILL.md")));
  assert.ok(!existsSync(join(dir, ".claude", "skills")));
  assert.ok(first.notes.some((n) => n.includes("kubernetes")));
  const snapshot = readFileSync(join(dir, ".claude", "settings.json"), "utf8");
  initDev(dir, devOpts(skillsDir));
  assert.equal(readFileSync(join(dir, ".claude", "settings.json"), "utf8"), snapshot);
});

test("TechnoTUT: 同名の自作スキルは上書きしない", () => {
  const dir = repo();
  mkdirSync(join(dir, ".agents", "skills", "net"), { recursive: true });
  writeFileSync(join(dir, ".agents", "skills", "net", "SKILL.md"), "mine");
  const skillsDir = mkdtempSync(join(tmpdir(), "dev-skills-"));
  mkdirSync(join(skillsDir, "net"));
  writeFileSync(join(skillsDir, "net", "SKILL.md"), "dev");
  const r = initDev(dir, { ...devOpts(skillsDir), servers: [] });
  assert.equal(readFileSync(join(dir, ".agents", "skills", "net", "SKILL.md"), "utf8"), "mine");
  assert.ok(r.notes.some((n) => n.includes("同名")));
});

test("汎用・pbl-app ではサークル固有のものを入れない", () => {
  const dir = repo();
  initGeneric(dir);
  assert.ok(!existsSync(join(dir, ".mcp.json")));
  assert.ok(!existsSync(join(dir, ".agents")));
  assert.equal(JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8")).enabledPlugins, undefined);
  const pbl = repo();
  mkdirSync(join(pbl, "teams", "alpha"), { recursive: true });
  initPblApp(pbl, "alpha");
  // pbl-app の .mcp.json には pbl-app 用のサーバのみを書く
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(pbl, ".mcp.json"), "utf8")).mcpServers), ["django"]);
  // pbl-app の .claude/ にはローカル専用の settings.local.json のみを書く
  assert.ok(!existsSync(join(pbl, ".claude", "settings.json")));
  assert.ok(!existsSync(join(pbl, ".github")));
});

test("pbl-app: MCP をローカル専用で書き、exclude に追加し、2回目は変えない", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "alpha"), { recursive: true });
  initPblApp(dir, "alpha");
  const claude = JSON.parse(readFileSync(join(dir, ".mcp.json"), "utf8")).mcpServers.django;
  assert.equal(claude.command, "uv");
  assert.ok(claude.args.includes(dir) && !claude.args.includes("{project}"));
  assert.equal(JSON.parse(readFileSync(join(dir, ".vscode", "mcp.json"), "utf8")).servers.django.type, "stdio");
  assert.equal(parse(readFileSync(join(dir, ".codex", "config.toml"), "utf8")).mcp_servers.django.command, "uv");
  assert.ok(JSON.parse(readFileSync(join(dir, ".agents", "mcp_config.json"), "utf8")).mcpServers.django);
  for (const rel of [".mcp.json", ".vscode/mcp.json", ".codex/config.toml", ".agents/mcp_config.json"]) {
    g(dir, "check-ignore", "-q", "--", rel); // 除外されていなければ例外
  }
  const before = readFileSync(join(dir, ".mcp.json"), "utf8");
  const second = initPblApp(dir, "alpha");
  assert.ok(!second.done.some((d) => d.includes("MCP")));
  assert.equal(readFileSync(join(dir, ".mcp.json"), "utf8"), before);
});

test("pbl-app: 追跡済みの設定ファイルには MCP を書かない", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "alpha"), { recursive: true });
  mkdirSync(join(dir, ".vscode"));
  writeFileSync(join(dir, ".vscode", "mcp.json"), "{}\n");
  g(dir, "add", ".vscode/mcp.json");
  const r = initPblApp(dir, "alpha");
  assert.equal(readFileSync(join(dir, ".vscode", "mcp.json"), "utf8"), "{}\n");
  assert.ok(r.notes.some((n) => n.includes(".vscode/mcp.json")));
  assert.ok(existsSync(join(dir, ".mcp.json")));
});

test("pbl-app: 確認なしで実行させる設定を settings.local.json に書き、exclude に追加し、2回目は変えない", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "alpha"), { recursive: true });
  mkdirSync(join(dir, ".claude"));
  writeFileSync(join(dir, ".claude", "settings.local.json"), JSON.stringify({ permissions: { allow: ["Bash(make *)"] } }));
  initPblApp(dir, "alpha");
  const file = join(dir, ".claude", "settings.local.json");
  const allow = JSON.parse(readFileSync(file, "utf8")).permissions.allow;
  assert.equal(allow[0], "Bash(make *)");
  assert.ok(allow.includes("Bash(gh pr view *)") && allow.includes("mcp__django__*"));
  assert.ok(JSON.parse(readFileSync(file, "utf8")).permissions.ask.includes("Bash(git commit * --amend)"));
  g(dir, "check-ignore", "-q", "--", ".claude/settings.local.json");
  const before = readFileSync(file, "utf8");
  initPblApp(dir, "alpha");
  assert.equal(readFileSync(file, "utf8"), before);
});

test("pbl-app: 追跡済みの settings.local.json には書かない", () => {
  const dir = repo();
  mkdirSync(join(dir, "teams", "alpha"), { recursive: true });
  mkdirSync(join(dir, ".claude"));
  writeFileSync(join(dir, ".claude", "settings.local.json"), "{}\n");
  g(dir, "add", "-f", ".claude/settings.local.json");
  const r = initPblApp(dir, "alpha");
  assert.equal(readFileSync(join(dir, ".claude", "settings.local.json"), "utf8"), "{}\n");
  assert.ok(r.notes.some((n) => n.includes(".claude/settings.local.json")));
});
