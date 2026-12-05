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
 * @returns {Array<{name:string, type:"http", url:string} | {name:string, type:"stdio", package:string, args:string[]}>}
 */
export function resolveServers(servers, versions) {
  return Object.entries(servers).map(([name, def]) => {
    if (def.type === "http") return { name, type: "http", url: def.url };
    if (def.type === "npm") {
      const version = versions[def.package];
      if (!version || !/^\d+\.\d+\.\d+/.test(version)) {
        throw new Error(`${def.package} のバージョンを package.json で完全固定してください（現在: ${version ?? "なし"}）`);
      }
      return { name, type: "stdio", package: `${def.package}@${version}`, args: def.args ?? [] };
    }
    throw new Error(`${name}: 未対応の type "${def.type}"`);
  });
}

/** stdio サーバを node + ランチャーで起動するコマンドに変換する。 */
export function stdioCommand(server, launcherPath) {
  return { command: "node", args: [launcherPath, server.package, ...server.args] };
}
