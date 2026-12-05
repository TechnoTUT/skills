// plugins.json → Claude Code の settings.json（マーケットプレイスの登録と、プラグインの有効化）
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadPlugins(repoRoot, scope) {
  const all = JSON.parse(readFileSync(join(repoRoot, "plugins.json"), "utf8")).plugins;
  return Object.entries(all)
    .map(([name, p]) => ({ name, id: `${name}@${p.marketplace}`, ...p }))
    .filter((p) => !scope || p.scope === scope);
}

/**
 * settings.json に、マーケットプレイス（自動更新オン）とプラグインの有効化を追記する。既存の設定は残す。
 * remove=true のときは、プラグインの有効化と、使われなくなったマーケットプレイスの登録を取り除く。
 */
export function mergePluginSettings(text, plugins, { remove = false } = {}) {
  const settings = text.trim() ? JSON.parse(text) : {};
  if (typeof settings !== "object" || Array.isArray(settings)) throw new Error("settings.json が JSON オブジェクトではありません");
  settings.extraKnownMarketplaces ??= {};
  settings.enabledPlugins ??= {};
  for (const p of plugins) {
    // builtin（Claude Code の公式マーケットプレイス）は最初から登録されているので、登録を書かず、消しもしない
    if (remove) {
      delete settings.enabledPlugins[p.id];
      const stillUsed = Object.keys(settings.enabledPlugins).some((id) => id.endsWith(`@${p.marketplace}`));
      if (!stillUsed && !p.builtin) delete settings.extraKnownMarketplaces[p.marketplace];
    } else {
      if (!p.builtin) settings.extraKnownMarketplaces[p.marketplace] = { source: { source: "github", repo: p.repo }, autoUpdate: true };
      settings.enabledPlugins[p.id] = true;
    }
  }
  for (const key of ["extraKnownMarketplaces", "enabledPlugins"]) {
    if (!Object.keys(settings[key]).length) delete settings[key];
  }
  return JSON.stringify(settings, null, 2) + "\n";
}
