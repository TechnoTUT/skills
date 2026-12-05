// リポジトリのモード判定。
// - technotut: TechnoTUT/* のリポジトリ。サークル固有のスキル・MCP を有効にする
// - pbl-app:   mikawa-pbl/pbl-app-*。チーム単位のモノレポ。サークル固有のものは使わない
// - generic:   それ以外。サークル固有のものは使わない
import { execFileSync } from "node:child_process";

const PBL_APP = /^mikawa-pbl\/pbl-app-[^/]+$/i;
const TECHNOTUT = /^technotut\/[^/]+$/i;

/** remote URL から "owner/repo" を取り出す。https / ssh (git@host:owner/repo) / ssh:// に対応。 */
export function parseRemote(url) {
  if (!url) return null;
  const trimmed = url.trim().replace(/\.git$/, "").replace(/\/+$/, "");
  const scp = trimmed.match(/^[^@/\s]+@[^:/\s]+:(.+)$/); // git@github.com:owner/repo
  const path = scp ? scp[1] : (() => {
    try {
      return new URL(trimmed).pathname.replace(/^\/+/, "");
    } catch {
      return null;
    }
  })();
  if (!path) return null;
  const parts = path.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

export function modeForSlug(slug) {
  if (slug && PBL_APP.test(slug)) return "pbl-app";
  if (slug && TECHNOTUT.test(slug)) return "technotut";
  return "generic";
}

export function git(cwd, ...args) {
  return execFileSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** 対象ディレクトリの Git ルート・remote・モードを返す。Git 管理外なら例外。 */
export function detectRepo(dir) {
  const root = git(dir, "rev-parse", "--show-toplevel");
  let remote = "";
  try {
    remote = git(root, "remote", "get-url", "origin");
  } catch {
    remote = "";
  }
  const slug = parseRemote(remote);
  return { root, remote, slug, mode: modeForSlug(slug) };
}
