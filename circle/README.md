# サークル固有のスキル

`circle/skills/<名前>/SKILL.md` に置いたスキルは、**TechnoTUT/* のリポジトリでだけ**有効になります。mikawa-pbl を含むそれ以外のリポジトリには入りません。

- ユーザー全体の設定（Claude Code のプラグイン、`npm run setup`）には入れません。
- TechnoTUT のリポジトリで `init-project` を実行すると、`.claude/skills/<名前>/`（Claude Code）と `.agents/skills/<名前>/`（Codex・Antigravity）にコピーします。commit すればメンバー全員に届きます。
- スキルを更新したら、各リポジトリで `init-project` を再実行して commit してください。

サークル固有の MCP サーバは、`servers.json` で `"scope": "technotut"` を付けます（http のみ対応）。こちらも `init-project` が `.mcp.json`・`.codex/config.toml`・`.agents/mcp_config.json` に書き込みます。
