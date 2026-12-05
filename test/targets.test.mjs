import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { parse } from "smol-toml";
import { userPaths, entryFor, mergeJson, mergeToml, toClaudePlugin } from "../scripts/lib/targets.mjs";
import { resolveServers } from "../scripts/lib/servers.mjs";

const servers = resolveServers(
  {
    context7: { type: "http", url: "https://mcp.context7.com/mcp" },
    playwright: { type: "npm", package: "@playwright/mcp", args: ["--isolated"] },
  },
  { global: { "@playwright/mcp": "0.0.85" } },
);
const launcher = "/opt/agent/bin/mcp-launch.mjs";
const entries = (tool) => Object.fromEntries(servers.map((s) => [s.name, entryFor(tool, s, launcher)]));

test("バージョンが固定されていなければ拒否する", () => {
  assert.throws(() => resolveServers({ p: { type: "npm", package: "x" } }, { global: { x: "^1.0.0" } }));
  // scope が technotut の版は circle/package.json から読む
  assert.throws(() => resolveServers({ p: { type: "npm", package: "x", scope: "technotut" } }, { global: { x: "1.0.0" } }), /circle\/package\.json/);
});

test("Claude プラグインは CLAUDE_PLUGIN_ROOT 経由で起動する", () => {
  const c = toClaudePlugin(servers);
  // 版は書かない（ランチャーが起動時に package.json から読むので、版の更新に generate が要らない）
  assert.deepEqual(c.mcpServers.playwright, { command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/bin/mcp-launch.mjs", "@playwright/mcp", "--isolated"] });
  assert.equal(c.mcpServers.context7.type, "http");
  // claude: false のサーバ（別のプラグインが入れるもの）は書かない
  const skip = resolveServers({ cf: { type: "http", url: "u", claude: false } }, {});
  assert.deepEqual(toClaudePlugin(skip), { mcpServers: {} });
});

test("OS ごとのパス", () => {
  const p = userPaths("/home/u");
  assert.equal(p.antigravity.mcp, join("/home/u", ".gemini", "config", "mcp_config.json"));
  assert.equal(p.codex.skills, join("/home/u", ".agents", "skills"));
  const w = userPaths("C:\\Users\\u", { COPILOT_HOME: "D:\\copilot" });
  assert.equal(w.copilot.mcp, join("D:\\copilot", "mcp-config.json"));
});

test("JSON のマージは既存のサーバとキーを残し、2回目は変化しない", () => {
  const existing = JSON.stringify({ other: 1, mcpServers: { mine: { url: "x", headers: { Authorization: "secret" } }, playwright: { command: "old" } } });
  const once = mergeJson(existing, entries("antigravity"));
  const parsed = JSON.parse(once);
  assert.equal(parsed.other, 1);
  assert.equal(parsed.mcpServers.mine.headers.Authorization, "secret");
  assert.equal(parsed.mcpServers.playwright.command, "node");
  assert.deepEqual(parsed.mcpServers.context7, { url: "https://mcp.context7.com/mcp" });
  assert.equal(mergeJson(once, entries("antigravity")), once);
  const removed = JSON.parse(mergeJson(once, entries("antigravity"), { remove: true }));
  assert.deepEqual(Object.keys(removed.mcpServers), ["mine"]);
});

test("Copilot には type と tools を付ける", () => {
  const e = entries("copilot");
  assert.equal(e.playwright.type, "local");
  assert.deepEqual(e.context7.tools, ["*"]);
});

test("TOML のマージはコメントと他の設定を残し、2回目は変化しない", () => {
  const existing = [
    "# 自分のメモ",
    'model = "gpt-5"',
    "",
    "[mcp_servers.mine]",
    'command = "foo"',
    "",
    "[mcp_servers.playwright]",
    'command = "old"',
    "",
    "[mcp_servers.playwright.env]",
    'A = "1"',
    "",
    "[profiles.x]",
    'model = "y"',
    "",
  ].join("\n");
  const once = mergeToml(existing, entries("codex"));
  assert.match(once, /# 自分のメモ/);
  const t = parse(once);
  assert.equal(t.model, "gpt-5");
  assert.equal(t.profiles.x.model, "y");
  assert.equal(t.mcp_servers.mine.command, "foo");
  assert.equal(t.mcp_servers.playwright.command, "node");
  assert.equal(t.mcp_servers.playwright.env, undefined);
  assert.equal(t.mcp_servers.context7.url, "https://mcp.context7.com/mcp");
  assert.equal(mergeToml(once, entries("codex")), once);
  const removed = parse(mergeToml(once, entries("codex"), { remove: true }));
  assert.deepEqual(Object.keys(removed.mcp_servers), ["mine"]);
});

test("空の TOML にも書ける・壊れた TOML は拒否する", () => {
  assert.equal(parse(mergeToml("", entries("codex"))).mcp_servers.context7.url, "https://mcp.context7.com/mcp");
  assert.throws(() => mergeToml("[broken", entries("codex")));
});

test("サークル固有のサーバはグローバルの設定に入らない", async () => {
  const { globalServers, circleServers } = await import("../scripts/lib/servers.mjs");
  const all = resolveServers(
    { a: { type: "http", url: "u" }, b: { type: "http", url: "v", scope: "technotut" }, k: { type: "npm", package: "k", scope: "technotut" } },
    { technotut: { k: "0.1.3" } },
  );
  assert.deepEqual(globalServers(all).map((s) => s.name), ["a"]);
  assert.deepEqual(circleServers(all).map((s) => s.name), ["b", "k"]);
  assert.throws(() => resolveServers({ d: { type: "http", url: "u", scope: "other" } }, {}), /scope/);
});

test("VS Code の .vscode/mcp.json は servers キーに書く", async () => {
  const { mergeFor } = await import("../scripts/lib/targets.mjs");
  const out = JSON.parse(mergeFor("vscode", '{"servers":{"mine":{"type":"stdio"}}}', { a: entryFor("vscode", { type: "http", url: "u" }) }));
  assert.deepEqual(out, { servers: { mine: { type: "stdio" }, a: { type: "http", url: "u" } } });
});

test("http サーバの各自の認証（ヘッダ）は引き継ぐ", () => {
  const json = JSON.stringify({ mcpServers: { context7: { url: "old", headers: { Authorization: "Bearer K" } } } });
  const merged = JSON.parse(mergeJson(json, entries("antigravity"))).mcpServers.context7;
  assert.deepEqual(merged, { url: "https://mcp.context7.com/mcp", headers: { Authorization: "Bearer K" } });
  const toml = '[mcp_servers.context7]\nurl = "old"\nbearer_token_env_var = "CTX7"\n\n[mcp_servers.context7.http_headers]\nX = "1"\n';
  const t = parse(mergeToml(toml, entries("codex"))).mcp_servers.context7;
  assert.deepEqual(JSON.parse(JSON.stringify(t)), { url: "https://mcp.context7.com/mcp", bearer_token_env_var: "CTX7", http_headers: { X: "1" } });
  // stdio サーバは丸ごと置き換える
  const pw = JSON.parse(mergeJson(JSON.stringify({ mcpServers: { playwright: { command: "npx", headers: {} } } }), entries("antigravity"))).mcpServers.playwright;
  assert.equal(pw.headers, undefined);
});
