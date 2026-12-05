// servers.json と package.json から、ツールに依存しない形のサーバ一覧を作る。
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadDefinitions(repoRoot) {
  const servers = JSON.parse(readFileSync(join(repoRoot, "servers.json"), "utf8")).servers;
  const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
  const versions = { ...pkg.dependencies, ...pkg.devDependencies };
  return resolveServers(servers, versions);
}

/**
 * @returns {Array<{name:string, scope:"global"|"technotut", type:"http", url:string} | {name:string, scope:"global", type:"stdio", package:string, args:string[]}>}
 */
export function resolveServers(servers, versions) {
  return Object.entries(servers).map(([name, def]) => {
    const scope = def.scope ?? "global";
    if (!["global", "technotut"].includes(scope)) throw new Error(`${name}: 未対応の scope "${scope}"`);
    if (def.type === "http") return { name, scope, type: "http", url: def.url };
    if (scope !== "global") {
      // プロジェクトに commit する設定には、端末ごとに違う絶対パス（ランチャー）を書けないため
      throw new Error(`${name}: scope "${scope}" のサーバは http のみ対応です`);
    }
    if (def.type === "npm") {
      const version = versions[def.package];
      if (!version || !/^\d+\.\d+\.\d+/.test(version)) {
        throw new Error(`${def.package} のバージョンを package.json で完全固定してください（現在: ${version ?? "なし"}）`);
      }
      return { name, scope, type: "stdio", package: `${def.package}@${version}`, args: def.args ?? [] };
    }
    throw new Error(`${name}: 未対応の type "${def.type}"`);
  });
}

/**
 * stdio サーバを node + ランチャーで起動するコマンドに変換する。
 * 版と引数はランチャーが起動時に読むので、設定には書かない（main への追従に generate が要らない）。
 */
export function stdioCommand(server, launcherPath) {
  return { command: "node", args: [launcherPath, server.name] };
}

export const globalServers = (servers) => servers.filter((s) => s.scope === "global");
export const circleServers = (servers) => servers.filter((s) => s.scope === "technotut");
