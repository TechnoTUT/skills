// ツールごとの設定ファイルの場所・形式への変換と、既存設定へのマージ。
// どのマージも「管理対象のサーバ名だけを置き換え、それ以外は残す」。
import { join } from "node:path";
import { parse as parseToml } from "smol-toml";
import { stdioCommand } from "./servers.mjs";

/** Claude Code プラグイン用 .mcp.json の内容。 */
export function toClaudePlugin(servers) {
  const launcher = "${CLAUDE_PLUGIN_ROOT}/bin/mcp-launch.mjs";
  const mcpServers = {};
  for (const s of servers.filter((x) => x.claude)) {
    mcpServers[s.name] = s.type === "http" ? { type: "http", url: s.url } : stdioCommand(s, launcher);
  }
  return { mcpServers };
}

/** 各ツールのユーザー設定の場所。home は os.homedir()、env は process.env 相当。 */
export function userPaths(home, env = {}) {
  const copilotHome = env.COPILOT_HOME || join(home, ".copilot");
  const codexHome = env.CODEX_HOME || join(home, ".codex");
  return {
    copilot: { mcp: join(copilotHome, "mcp-config.json"), detect: copilotHome },
    codex: { mcp: join(codexHome, "config.toml"), detect: codexHome, skills: join(home, ".agents", "skills") },
    claude: {
      settings: join(env.CLAUDE_CONFIG_DIR || join(home, ".claude"), "settings.json"),
      skills: join(env.CLAUDE_CONFIG_DIR || join(home, ".claude"), "skills"),
      detect: env.CLAUDE_CONFIG_DIR || join(home, ".claude"),
    },
    antigravity: {
      settings: join(home, ".gemini", "antigravity-cli", "settings.json"),
      mcp: join(home, ".gemini", "config", "mcp_config.json"),
      detect: join(home, ".gemini"),
      skills: join(home, ".gemini", "config", "skills"),
    },
  };
}

export const TOOLS = ["copilot", "codex", "antigravity"];

/** ツールごとの1サーバ分のエントリ。 */
export function entryFor(tool, server, launcherPath) {
  if (server.type === "http") {
    if (tool === "claude" || tool === "vscode") return { type: "http", url: server.url };
    if (tool === "copilot") return { type: "http", url: server.url, tools: ["*"] };
    if (tool === "antigravity") return { url: server.url };
    if (tool === "codex") return { url: server.url };
  }
  const cmd = stdioCommand(server, launcherPath);
  if (tool === "copilot") return { type: "local", ...cmd, tools: ["*"] };
  if (tool === "vscode") return { type: "stdio", ...cmd };
  return cmd;
}

/** JSON 形式の設定にマージする。text は既存ファイルの内容（無ければ空）。key は mcpServers（VS Code の .vscode/mcp.json は servers）。 */
export function mergeJson(text, entries, { remove = false, key = "mcpServers" } = {}) {
  const config = text.trim() ? JSON.parse(text) : {};
  if (typeof config !== "object" || Array.isArray(config)) throw new Error("設定ファイルが JSON オブジェクトではありません");
  config[key] ??= {};
  for (const [name, entry] of Object.entries(entries)) {
    if (remove) delete config[key][name];
    else config[key][name] = withKeptAuth(config[key][name], entry, JSON_AUTH_KEYS);
  }
  return JSON.stringify(config, null, 2) + "\n";
}

// 各自の API キーなど（http サーバの認証）は、置き換えても引き継ぐ
const JSON_AUTH_KEYS = ["headers"];
const TOML_AUTH_KEYS = ["http_headers", "env_http_headers", "bearer_token_env_var"];
function withKeptAuth(previous, entry, keys) {
  if (!previous || typeof previous !== "object" || !("url" in entry || "serverUrl" in entry)) return entry;
  const kept = Object.fromEntries(keys.filter((k) => previous[k] !== undefined).map((k) => [k, previous[k]]));
  return { ...entry, ...kept };
}

const tomlKey = (k) => (/^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k));
const tomlValue = (v) =>
  Array.isArray(v)
    ? `[${v.map(tomlValue).join(", ")}]`
    : v && typeof v === "object"
      ? `{ ${Object.entries(v).map(([k, x]) => `${tomlKey(k)} = ${tomlValue(x)}`).join(", ")} }`
      : JSON.stringify(v);

/**
 * Codex の config.toml にマージする。コメントや他の設定を保つため、
 * 管理対象の [mcp_servers.<name>]（とそのサブテーブル）だけを行単位で取り除いてから末尾に追記する。
 */
export function mergeToml(text, entries, { remove = false } = {}) {
  const previous = parseToml(text).mcp_servers ?? {}; // 壊れた既存ファイルには手を出さない
  entries = Object.fromEntries(Object.entries(entries).map(([n, e]) => [n, withKeptAuth(previous[n], e, TOML_AUTH_KEYS)]));
  const names = new Set(Object.keys(entries));
  const header = /^\s*\[\s*mcp_servers\s*\.\s*(?:"([^"]+)"|([A-Za-z0-9_-]+))\s*(?:\..*)?\]\s*(?:#.*)?$/;
  const anyHeader = /^\s*\[/;
  const out = [];
  let skipping = false;
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(header);
    if (m) skipping = names.has(m[1] ?? m[2]);
    else if (anyHeader.test(line)) skipping = false;
    if (!skipping) out.push(line);
  }
  let result = out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/\s+$/, "");
  if (!remove) {
    const blocks = Object.entries(entries).map(([name, entry]) =>
      [`[mcp_servers.${tomlKey(name)}]`, ...Object.entries(entry).map(([k, v]) => `${k} = ${tomlValue(v)}`)].join("\n"),
    );
    result = [result, ...blocks].filter(Boolean).join("\n\n");
  }
  result = result ? result + "\n" : "";
  parseToml(result); // 書き込む前に結果を検証する
  return result;
}

export function mergeFor(tool, text, entries, opts = {}) {
  if (tool === "codex") return mergeToml(text, entries, opts);
  return mergeJson(text, entries, { ...opts, key: tool === "vscode" ? "servers" : "mcpServers" });
}

/**
 * Claude Code 以外のツールの、プロジェクト単位の MCP 設定（サークル固有の http サーバを TechnoTUT のリポジトリにだけ入れる）。
 * Claude Code は technotut-dev プラグインで入れるので、Claude Code も読むルートの .mcp.json は使わない（二重になるため）。
 */
export function projectTargets(root) {
  return [
    { tool: "vscode", label: "VS Code Copilot", rel: ".vscode/mcp.json" },
    { tool: "codex", label: "Codex", rel: ".codex/config.toml" },
    { tool: "antigravity", label: "Antigravity", rel: ".agents/mcp_config.json" },
  ].map((t) => ({ ...t, file: join(root, ...t.rel.split("/")) }));
}
