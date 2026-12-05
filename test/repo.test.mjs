import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRemote, modeForSlug } from "../scripts/lib/repo.mjs";

test("remote URL から owner/repo を取り出す", () => {
  assert.equal(parseRemote("https://github.com/mikawa-pbl/pbl-app-2026.git"), "mikawa-pbl/pbl-app-2026");
  assert.equal(parseRemote("git@github.com:mikawa-pbl/pbl-app-2026.git"), "mikawa-pbl/pbl-app-2026");
  assert.equal(parseRemote("ssh://git@github.com/TechnoTUT/skills"), "TechnoTUT/skills");
  assert.equal(parseRemote("https://github.com/TechnoTUT/skills/"), "TechnoTUT/skills");
  assert.equal(parseRemote(""), null);
});

test("TechnoTUT/* だけが technotut モード", () => {
  assert.equal(modeForSlug("TechnoTUT/skills"), "technotut");
  assert.equal(modeForSlug("technotut/network"), "technotut");
  assert.equal(modeForSlug("TechnoTUTx/skills"), "generic");
  assert.equal(modeForSlug("someone/TechnoTUT"), "generic");
});

test("pbl-app-* だけが pbl-app モード", () => {
  assert.equal(modeForSlug("mikawa-pbl/pbl-app-2026"), "pbl-app");
  assert.equal(modeForSlug("mikawa-pbl/pbl-app-2027"), "pbl-app");
  assert.equal(modeForSlug("Mikawa-PBL/pbl-app-2026"), "pbl-app");
  assert.equal(modeForSlug("mikawa-pbl/other"), "generic");
  assert.equal(modeForSlug("someone/pbl-app-2026"), "generic");
  assert.equal(modeForSlug(null), "generic");
});
