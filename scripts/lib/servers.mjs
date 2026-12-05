// servers.json と package.json から、ツールに依存しない形のサーバ一覧を作る。
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** scope ごとの「ランチャーと package.json を置くフォルダ」（リポジトリのルートからの相対） */
export const SCOPE_DIRS = { global: ".", technotut: "dev" };
/** scope: pbl-app は init-project が pbl-app のリポジトリにローカル専用で書く。npm のサーバは置けない（ランチャーがないため） */
const SCOPES = [...Object.keys(SCOPE_DIRS), "pbl-app"];

function versionsOf(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  return { ...pkg.dependencies, ...pkg.devDependencies };
}

export function loadDefinitions(repoRoot) {
  const servers = JSON.parse(readFileSync(join(repoRoot, "servers.json"), "utf8")).servers;
  const versions = Object.fromEntries(Object.entries(SCOPE_DIRS).map(([scope, rel]) => [scope, versionsOf(join(repoRoot, rel))]));
  return resolveServers(servers, versions);
}

/**
 * @param versions scope ごとの { パッケージ名: 版 }
 * @returns {Array<{name:string, scope:string, claude:boolean, type:"http", url:string}
 *                | {name:string, scope:string, claude:boolean, type:"stdio", package:string, version:string, args:string[]}
 *                | {name:string, scope:string, claude:boolean, type:"stdio", command:string, args:string[]}>}
 */
export function resolveServers(servers, versions) {
  return Object.entries(servers).map(([name, def]) => {
    const scope = def.scope ?? "global";
    if (!SCOPES.includes(scope)) throw new Error(`${name}: 未対応の scope "${scope}"`);
    const claude = def.claude !== false;
    if (def.type === "http") return { name, scope, claude, type: "http", url: def.url };
    // command: ランチャーを使わず、そのコマンドで起動する。版は args の中で固定する。例: uv run --with pkg==1.2.3
    if (def.type === "command") {
      if (!def.command) throw new Error(`${name}: command がありません`);
      return { name, scope, claude, type: "stdio", command: def.command, args: def.args ?? [] };
    }
    if (def.type === "npm") {
      if (!(scope in SCOPE_DIRS)) throw new Error(`${name}: scope "${scope}" には npm のサーバを置けません`);
      const version = versions[scope]?.[def.package];
      if (!version || !/^\d+\.\d+\.\d+/.test(version)) {
        const file = scope === "global" ? "package.json" : `${SCOPE_DIRS[scope]}/package.json`;
        throw new Error(`${def.package} の版は ${file} の devDependencies で完全固定にします（現在: ${version ?? "なし"}）`);
      }
      return { name, scope, claude, type: "stdio", package: def.package, version, args: def.args ?? [] };
    }
    throw new Error(`${name}: 未対応の type "${def.type}"`);
  });
}

/**
 * stdio サーバを node + ランチャーで起動するコマンドに変換する。
 * 版はランチャーが起動時に package.json から読むので、設定には書かない（main への追従に generate が要らない）。
 */
export function stdioCommand(server, launcherPath) {
  if (server.command) return { command: server.command, args: server.args };
  return { command: "node", args: [launcherPath, server.package, ...server.args] };
}

export const globalServers = (servers) => servers.filter((s) => s.scope === "global");
export const devServers = (servers) => servers.filter((s) => s.scope === "technotut");
export const pblAppServers = (servers) => servers.filter((s) => s.scope === "pbl-app");
