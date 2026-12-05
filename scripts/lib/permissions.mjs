// permissions.json → Claude Code の permissions.allow・permissions.ask 用ルール
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const loadPermissions = (repoRoot) => JSON.parse(readFileSync(join(repoRoot, "permissions.json"), "utf8"));

/** mode（generic・technotut・pbl-app）に応じた allow ルール。pbl-app には共通のものに加えて pbl-app 用を足す。 */
export function claudeAllowRules(permissions, mode) {
  return [...permissions.common, ...(mode === "pbl-app" ? permissions["pbl-app"] : [])];
}

/** allow に一致しても毎回確認させるルール（git commit --amend など）。全モード共通。 */
export const claudeAskRules = (permissions) => permissions.ask ?? [];

/** ask の定義の誤りを返す。Bash(...) の形にし、全コマンドに一致するものは入れない。 */
export function validateAskRules(rules) {
  return rules.filter((r) => !/^Bash\(.*[^*\s].*\)$/.test(r) || r === "Bash(*)").map((r) => `${r}: ask は Bash(<コマンド>) の形で書く`);
}

/**
 * 定義の誤りを返す。Bash は「Bash(<コマンド> *)」の形にそろえ、全コマンドを許す Bash・Bash(*) は入れない。
 * MCP は mcp__<サーバ>__ で始め、サーバ名にワイルドカードを含めない（Claude Code が無視するため）。
 */
export function validateAllowRules(rules) {
  const errors = [];
  const seen = new Set();
  for (const r of rules) {
    if (seen.has(r)) errors.push(`${r}: 重複しています`);
    seen.add(r);
    if (r.startsWith("Bash")) {
      if (!/^Bash\([^*()]+ \*\)$/.test(r)) errors.push(`${r}: Bash は「Bash(<コマンド> *)」の形で書く`);
    } else if (!/^mcp__[\w-]+__[\w*-]+$/.test(r)) {
      errors.push(`${r}: Bash(...) か mcp__<サーバ>__<ツール> の形で書く`);
    }
  }
  return errors;
}
