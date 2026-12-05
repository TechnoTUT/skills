import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { claudeDenyRules, antigravityDenyRules, mergeDenySettings, loadSecrets } from "../scripts/lib/secrets.mjs";

const secrets = { project: [".env", "*.pem"], home: [".ssh/**", ".git-credentials"] };

test("Claude: ユーザー全体は //**/ とホーム、プロジェクトは **/ だけ", () => {
  assert.deepEqual(claudeDenyRules(secrets), ["Read(//**/.env)", "Read(//**/*.pem)", "Read(~/.ssh/**)", "Read(~/.git-credentials)"]);
  assert.deepEqual(claudeDenyRules(secrets, "project"), ["Read(**/.env)", "Read(**/*.pem)"]);
});

test("Antigravity: ホーム配下は絶対パス（Windows も / 区切り）", () => {
  assert.deepEqual(antigravityDenyRules(secrets, "C:\\Users\\u"), [
    "read_file(.env)",
    "read_file(*.pem)",
    "read_file(C:/Users/u/.ssh)",
    "read_file(C:/Users/u/.git-credentials)",
  ]);
});

test("マージは既存の設定・ルールを残し、2回目は変化せず、取り外しは自分のルールだけ消す", () => {
  const existing = JSON.stringify({ model: "x", permissions: { allow: ["Bash(ls)"], deny: ["Read(./mine)"] } });
  const rules = claudeDenyRules(secrets);
  const once = mergeDenySettings(existing, rules);
  const parsed = JSON.parse(once);
  assert.equal(parsed.model, "x");
  assert.deepEqual(parsed.permissions.allow, ["Bash(ls)"]);
  assert.equal(parsed.permissions.deny[0], "Read(./mine)");
  assert.equal(parsed.permissions.deny.length, 1 + rules.length);
  assert.equal(mergeDenySettings(once, rules), once);
  assert.deepEqual(JSON.parse(mergeDenySettings(once, rules, { remove: true })).permissions, { allow: ["Bash(ls)"], deny: ["Read(./mine)"] });
  assert.deepEqual(JSON.parse(mergeDenySettings(mergeDenySettings("", rules), rules, { remove: true })), {});
});

test("secrets.json に .env と SSH 鍵が入っている", () => {
  const s = loadSecrets(fileURLToPath(new URL("..", import.meta.url)));
  assert.ok(s.project.includes(".env") && s.project.includes(".env.*"));
  assert.ok(s.home.includes(".ssh/**"));
});
