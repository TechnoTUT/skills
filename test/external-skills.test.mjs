import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadExternalSkills, validateExternalSkills, renameSkill } from "../scripts/lib/external-skills.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("external-skills.json: 定義に誤りがない", () => {
  const skills = loadExternalSkills(root);
  assert.ok(skills.length > 0);
  assert.deepEqual(validateExternalSkills(skills), []);
});

test("外部スキルの定義の誤りを検出する", () => {
  const ok = { name: "a", repo: "o/r", path: "skills/a", ref: "0".repeat(40), license: "MIT" };
  assert.deepEqual(validateExternalSkills([ok]), []);
  assert.equal(validateExternalSkills([ok], ["a"]).length, 1);
  assert.equal(validateExternalSkills([{ ...ok, ref: "main" }]).length, 1);
  assert.equal(validateExternalSkills([{ ...ok, name: "ddd:a" }]).length, 1);
  assert.equal(validateExternalSkills([{ ...ok, license: undefined }]).length, 1);
});

test("SKILL.md の name をフォルダ名に合わせ、本文の name: は変えない", () => {
  const text = "---\nname: ddd:software-architecture\ndescription: x\n---\n\nname: body\n";
  assert.equal(renameSkill(text, "software-architecture"), "---\nname: software-architecture\ndescription: x\n---\n\nname: body\n");
  const crlf = "---\r\nname: old\r\ndescription: x\r\n---\r\n";
  assert.equal(renameSkill(crlf, "new"), "---\r\nname: new\r\ndescription: x\r\n---\r\n");
});
