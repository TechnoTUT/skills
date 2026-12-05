import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { initGeneric, initPblApp } from "../scripts/init-project.mjs";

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
  assert.equal(first.done.length, 2);
  const second = initGeneric(dir);
  assert.equal(second.done.length, 0);
});

test("汎用: 既存の AGENTS.md は変えず、CLAUDE.md があれば案内する", () => {
  const dir = repo();
  writeFileSync(join(dir, "AGENTS.md"), "mine\n");
  writeFileSync(join(dir, "CLAUDE.md"), "claude\n");
  const r = initGeneric(dir);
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
