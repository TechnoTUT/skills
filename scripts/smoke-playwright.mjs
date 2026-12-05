#!/usr/bin/env node
// Playwright MCP の接続確認（InvTechno の check_mcp.py と同じ流れを Node だけで行う）。
// ローカルに一時 HTTP サーバを立て、initialize → tools/list → navigate → snapshot → screenshot → browser_close。
//
//   node scripts/smoke-playwright.mjs [--keep]
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDefinitions, stdioCommand } from "./lib/servers.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const server = loadDefinitions(repoRoot).find((s) => s.name === "playwright");
const { command, args } = stdioCommand(server, join(repoRoot, "bin", "mcp-launch.mjs"));

const page = `<!doctype html><title>smoke</title><h1>TechnoTUT smoke</h1><a href="#next">次へ</a>`;
const http = createServer((_, res) => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page));
await new Promise((r) => http.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${http.address().port}/`;

const cwd = mkdtempSync(join(tmpdir(), "pw-smoke-"));
const child = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "inherit"] });
let buffer = "";
const pending = new Map();
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  let i;
  while ((i = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, i).trim();
    buffer = buffer.slice(i + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});
let nextId = 1;
const request = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error(`${method} がタイムアウトしました`)), 120_000);
    pending.set(id, (msg) => {
      clearTimeout(timer);
      msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
const call = async (name, args = {}) => {
  const result = await request("tools/call", { name, arguments: args });
  if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content)}`);
  return result.content.map((c) => c.text ?? "").join("\n");
};
const step = (label) => console.log(`- ${label}`);

let ok = false;
try {
  const init = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "technotut-smoke", version: "0" },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  step(`initialize: ${init.serverInfo.name} ${init.serverInfo.version}`);
  const { tools } = await request("tools/list");
  step(`tools/list: ${tools.length} 個`);
  for (const t of ["browser_navigate", "browser_snapshot", "browser_close"]) {
    if (!tools.some((x) => x.name === t)) throw new Error(`${t} がありません`);
  }
  await call("browser_navigate", { url });
  const snap = await call("browser_snapshot");
  if (!snap.includes("TechnoTUT smoke")) throw new Error("スナップショットに見出しがありません");
  step("navigate + snapshot: OK");
  if (tools.some((x) => x.name === "browser_take_screenshot")) {
    await call("browser_take_screenshot");
    step(`screenshot（ファイル名なし）の保存先: ${findFiles(cwd).join(", ") || "作業ディレクトリ外"}`);
  }
  await call("browser_close");
  step("browser_close: OK");
  ok = true;
} catch (error) {
  console.error(`失敗: ${error.message}`);
} finally {
  // 実際のクライアントと同じく標準入力を閉じて終了を伝え、終わらなければ止める
  const exited = new Promise((r) => child.once("exit", r));
  child.stdin.end();
  const timer = setTimeout(() => child.kill(), 10_000);
  await exited;
  clearTimeout(timer);
  http.close();
  if (!process.argv.includes("--keep")) {
    try {
      // Windows では子プロセスの終了直後にフォルダがまだ使用中のことがある
      rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    } catch (error) {
      console.warn(`一時フォルダを削除できませんでした（結果には影響しません）: ${error.message}`);
    }
  }
  console.log(ok ? "PASS" : "FAIL");
  process.exit(ok ? 0 : 1);
}

function findFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath ?? d.path, d.name).slice(dir.length + 1));
}
