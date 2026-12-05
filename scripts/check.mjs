// リポジトリの整合性チェック: JSON の構文、スキルの frontmatter、Markdown の相対リンク。
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadExternalSkills, validateExternalSkills } from "./lib/external-skills.mjs";
import { loadPermissions, validateAllowRules, validateAskRules } from "./lib/permissions.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.name === "node_modules" || d.name === ".git" ? [] : d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
const files = walk(root);

for (const f of files.filter((f) => f.endsWith(".json"))) {
  try {
    JSON.parse(readFileSync(f, "utf8"));
  } catch (e) {
    errors.push(`${relative(root, f)}: JSON が壊れています (${e.message})`);
  }
}

const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
for (const entry of market.plugins) {
  const manifest = join(root, entry.source, ".claude-plugin", "plugin.json");
  if (!existsSync(manifest)) {
    errors.push(`marketplace.json の ${entry.name}: ${entry.source}/.claude-plugin/plugin.json がありません`);
    continue;
  }
  const plugin = JSON.parse(readFileSync(manifest, "utf8"));
  if (plugin.name !== entry.name) errors.push(`marketplace.json の ${entry.name} と ${entry.source} の plugin.json の名前が違います`);
  if ("version" in plugin || "version" in entry) errors.push(`${entry.name}: version を書くと commit が利用者に届かなくなります`);
}

// ランチャーはルートと dev/ に同じものを置く（各プラグインのフォルダの中に必要なため）
if (readFileSync(join(root, "bin/mcp-launch.mjs"), "utf8") !== readFileSync(join(root, "dev/bin/mcp-launch.mjs"), "utf8")) {
  errors.push("bin/mcp-launch.mjs と dev/bin/mcp-launch.mjs が違います。bin/ のものを dev/bin/ にコピーします");
}

for (const base of ["skills", "dev/skills"]) for (const dir of readdirSync(join(root, base), { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const file = join(root, base, dir.name, "SKILL.md");
  if (!existsSync(file)) {
    errors.push(`${base}/${dir.name}/SKILL.md がありません`);
    continue;
  }
  const fm = readFileSync(file, "utf8").replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n/);
  const name = fm?.[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  const desc = fm?.[1].match(/^description:\s*(.+)$/m)?.[1].trim();
  if (name !== dir.name) errors.push(`${base}/${dir.name}/SKILL.md: name がフォルダ名と一致しません (${name})`);
  if (!desc) errors.push(`${base}/${dir.name}/SKILL.md: description がありません`);
}

const ownSkills = readdirSync(join(root, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
errors.push(...validateExternalSkills(loadExternalSkills(root), ownSkills).map((e) => `external-skills.json の ${e}`));
const permissions = loadPermissions(root);
errors.push(...validateAllowRules([...permissions.common, ...permissions["pbl-app"]]).map((e) => `permissions.json の ${e}`));
errors.push(...validateAskRules(permissions.ask ?? []).map((e) => `permissions.json の ${e}`));

for (const f of files.filter((f) => f.endsWith(".md"))) {
  const text = readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = join(dirname(f), decodeURIComponent(target.split("#")[0]));
    if (!existsSync(path)) errors.push(`${relative(root, f)}: リンク切れ ${target}`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => `- ${e}`).join("\n"));
  process.exit(1);
}
console.log("チェック OK");
