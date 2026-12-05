// secrets.json → 各ツールの「読ませない」設定。
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const loadSecrets = (repoRoot) => JSON.parse(readFileSync(join(repoRoot, "secrets.json"), "utf8"));

/**
 * Claude Code の permissions.deny 用ルール。Read の deny は Edit/Write と、Bash の cat・head などのファイル読み取りも止める（実機で確認済み）。
 * scope: "user"（~/.claude/settings.json。//**\/ で全ディレクトリ・全ドライブに一致し、ホーム配下の認証情報も含む）
 *        "project"（.claude/settings.json。プロジェクト内だけ）
 */
export function claudeDenyRules(secrets, scope = "user") {
  if (scope === "project") return secrets.project.map((p) => `Read(**/${p})`);
  return [...secrets.project.map((p) => `Read(//**/${p})`), ...secrets.home.map((p) => `Read(~/${p})`)];
}

/** Antigravity（CLI）の permissions.deny 用ルール。ホーム配下は絶対パスにする。 */
export function antigravityDenyRules(secrets, home) {
  const abs = (p) => `${home.replace(/\\/g, "/").replace(/\/$/, "")}/${p.replace(/\/\*\*$/, "")}`;
  return [...secrets.project.map((p) => `read_file(${p})`), ...secrets.home.map((p) => `read_file(${abs(p)})`)];
}

/**
 * settings.json（Claude Code・Antigravity CLI 共通の permissions 形式）の permissions[kind] にルールをマージする。既存の設定・ルールは残す。
 * kind は deny・allow など。remove=true のときは、このリポジトリが入れたルール（rules）だけを取り除く。
 */
export function mergePermissionRules(text, kind, rules, { remove = false } = {}) {
  const settings = text.trim() ? JSON.parse(text) : {};
  if (typeof settings !== "object" || Array.isArray(settings)) throw new Error("settings.json が JSON オブジェクトではありません");
  if (settings.permissions !== undefined && (typeof settings.permissions !== "object" || Array.isArray(settings.permissions))) {
    throw new Error("permissions がオブジェクトではありません");
  }
  settings.permissions ??= {};
  const current = settings.permissions[kind] ?? [];
  const next = remove ? current.filter((r) => !rules.includes(r)) : [...current, ...rules.filter((r) => !current.includes(r))];
  if (next.length) settings.permissions[kind] = next;
  else delete settings.permissions[kind];
  if (!Object.keys(settings.permissions).length) delete settings.permissions;
  return JSON.stringify(settings, null, 2) + "\n";
}

export const mergeDenySettings = (text, rules, options) => mergePermissionRules(text, "deny", rules, options);
