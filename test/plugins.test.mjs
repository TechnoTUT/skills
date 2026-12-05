import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadPlugins, mergePluginSettings } from "../scripts/lib/plugins.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("plugins.json: 全体は technotut・yomiyasu・言語サーバー、TechnoTUT のみは technotut-dev と cloudflare", () => {
  assert.deepEqual(loadPlugins(root, "global").map((p) => p.id), [
    "technotut@skills",
    "yomiyasu@yomiyasu",
    "rust-analyzer-lsp@claude-plugins-official",
    "gopls-lsp@claude-plugins-official",
    "typescript-lsp@claude-plugins-official",
    "pyright-lsp@claude-plugins-official",
  ]);
  assert.deepEqual(loadPlugins(root, "technotut").map((p) => p.id), ["technotut-dev@skills", "cloudflare@cloudflare"]);
});

test("プラグインの設定は既存を残して追記し、取り外しは使われなくなったマーケットプレイスだけ消す", () => {
  const plugins = loadPlugins(root, "global");
  const existing = JSON.stringify({ theme: "dark", enabledPlugins: { "mine@other": true }, extraKnownMarketplaces: { other: { source: { source: "github", repo: "a/b" } } } });
  const once = mergePluginSettings(existing, plugins);
  const s = JSON.parse(once);
  assert.equal(s.theme, "dark");
  assert.equal(s.enabledPlugins["mine@other"], true);
  assert.equal(s.enabledPlugins["yomiyasu@yomiyasu"], true);
  assert.deepEqual(s.extraKnownMarketplaces.yomiyasu, { source: { source: "github", repo: "nanaism/yomiyasu" }, autoUpdate: true });
  // 公式のマーケットプレイスは登録を書かず、プラグインの有効化のみを書く
  assert.equal(s.enabledPlugins["gopls-lsp@claude-plugins-official"], true);
  assert.equal(s.extraKnownMarketplaces["claude-plugins-official"], undefined);
  assert.equal(mergePluginSettings(once, plugins), once);
  // technotut-dev@skills が残っていれば、skills マーケットプレイスは消さない
  const withDev = JSON.parse(mergePluginSettings(once, loadPlugins(root, "technotut")));
  const removed = JSON.parse(mergePluginSettings(JSON.stringify(withDev), plugins, { remove: true }));
  assert.equal(removed.enabledPlugins["technotut@skills"], undefined);
  assert.ok(removed.extraKnownMarketplaces.skills);
  assert.equal(removed.extraKnownMarketplaces.yomiyasu, undefined);
  assert.deepEqual(JSON.parse(mergePluginSettings(existing, plugins, { remove: true })), JSON.parse(existing));
});
