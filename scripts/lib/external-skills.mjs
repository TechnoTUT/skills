// external-skills.json → 外部のリポジトリから取得して導入するスキル
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadExternalSkills(repoRoot) {
  const all = JSON.parse(readFileSync(join(repoRoot, "external-skills.json"), "utf8")).skills;
  return Object.entries(all).map(([name, s]) => ({ name, ...s }));
}

/** 定義の誤りを返す。name は skills/ のスキルと重複させない。ref はコミットの SHA で固定する。 */
export function validateExternalSkills(skills, ownNames = []) {
  const errors = [];
  for (const s of skills) {
    if (!/^[a-z0-9-]+$/.test(s.name)) errors.push(`${s.name}: 名前は英小文字・数字・ハイフンのみ`);
    if (ownNames.includes(s.name)) errors.push(`${s.name}: skills/ のスキルと名前が重複しています`);
    if (!/^[\w.-]+\/[\w.-]+$/.test(s.repo ?? "")) errors.push(`${s.name}: repo は owner/name の形式`);
    if (!s.path) errors.push(`${s.name}: path がありません`);
    if (!/^[0-9a-f]{40}$/.test(s.ref ?? "")) errors.push(`${s.name}: ref は40桁のコミットの SHA`);
    if (!s.license) errors.push(`${s.name}: license がありません`);
  }
  return errors;
}

/**
 * SKILL.md の frontmatter の name をフォルダ名に合わせる。
 * 上流には "ddd:software-architecture" のようにプラグイン名を含むものがあり、ユーザーのスキルとしては読まれないため。
 */
export function renameSkill(text, name) {
  return text.replace(/^(---\r?\n[\s\S]*?^name:[ \t]*)(.*)$/m, (_, head) => `${head}${name}`);
}
