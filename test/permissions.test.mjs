import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadPermissions, claudeAllowRules, claudeAskRules, validateAllowRules, validateAskRules } from "../scripts/lib/permissions.mjs";
import { mergePermissionRules } from "../scripts/lib/secrets.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("permissions.json: 定義に誤りがなく、push と全コマンドの許可を含まない", () => {
  const p = loadPermissions(root);
  const all = [...p.common, ...p["pbl-app"]];
  assert.deepEqual(validateAllowRules(all), []);
  assert.ok(!all.some((r) => /git push|gh pr (create|merge)|gh api/.test(r)));
  assert.deepEqual(validateAskRules(p.ask), []);
});

test("git commit は許可し、--amend は位置によらず確認させる", () => {
  const ask = claudeAskRules(loadPermissions(root));
  assert.ok(loadPermissions(root).common.includes("Bash(git commit *)"));
  for (const r of ["Bash(git commit --amend *)", "Bash(git commit * --amend *)", "Bash(git commit * --amend)"]) assert.ok(ask.includes(r));
  assert.deepEqual(validateAskRules(["Bash(*)", "Read(x)", "Bash(git commit --amend *)"]).length, 2);
});

test("pbl-app にだけ pbl-app 用のルールを足す", () => {
  const p = { common: ["Bash(a *)"], "pbl-app": ["Bash(b *)"] };
  assert.deepEqual(claudeAllowRules(p, "generic"), ["Bash(a *)"]);
  assert.deepEqual(claudeAllowRules(p, "technotut"), ["Bash(a *)"]);
  assert.deepEqual(claudeAllowRules(p, "pbl-app"), ["Bash(a *)", "Bash(b *)"]);
});

test("validateAllowRules: 全コマンドの許可やサーバ名のワイルドカードを誤りにする", () => {
  assert.equal(validateAllowRules(["Bash", "Bash(*)", "Bash(ls)", "mcp__*", "Bash(ls *)", "Bash(ls *)"]).length, 5);
  assert.deepEqual(validateAllowRules(["Bash(go test *)", "mcp__plugin_technotut_context7__*"]), []);
});

test("allow のマージは deny と他の設定を残す", () => {
  const text = JSON.stringify({ permissions: { deny: ["Read(**/.env)"], allow: ["Bash(make *)"] } });
  const merged = JSON.parse(mergePermissionRules(text, "allow", ["Bash(go test *)", "Bash(make *)"]));
  assert.deepEqual(merged.permissions, { deny: ["Read(**/.env)"], allow: ["Bash(make *)", "Bash(go test *)"] });
});
