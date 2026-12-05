// リポジトリの整合性チェック: JSON の構文、スキルの frontmatter、Markdown の相対リンク。
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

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

const plugin = JSON.parse(readFileSync(join(root, ".claude-plugin/plugin.json"), "utf8"));
const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
if (!market.plugins.some((p) => p.name === plugin.name)) errors.push("marketplace.json に plugin.json と同じ名前のプラグインがありません");

for (const base of ["skills", "circle/skills"]) for (const dir of readdirSync(join(root, base), { withFileTypes: true }).filter((d) => d.isDirectory())) {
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
