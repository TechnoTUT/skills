# TechnoTUT/skills

TechnoTUT で開発するときの AI エージェント（Claude Code / VS Code Copilot / Codex / Antigravity）の設定を、まとめて入れるためのリポジトリです。

| 入るもの | 内容 |
| --- | --- |
| MCP サーバ | **Context7**（ライブラリの最新ドキュメント。API キーなし）、**Playwright**（ブラウザ操作。[使い方](docs/playwright.md)） |
| スキル | **git-workflow**（ブランチ準備・コミット・push）、**pr-review**（PR 前のセルフレビュー・PR 本文・issue の紐付け） |
| astryx | デザインシステムの CLI（`@astryxdesign/cli`）とスキル |
| AGENTS.md の雛形 | 開発中のプロジェクトに置く、エージェント向けの入口 |

GitHub は MCP ではなく `gh` コマンドで扱います。[GitHub CLI](https://cli.github.com/) を入れて `gh auth login` しておいてください。

内容の多くは、InvTechno チーム（mikawa-pbl/pbl-app-2026）が AI 駆動開発で試した運用をもとにしています。

## 必要なもの

- Node.js 20 以上（LTS 推奨）
- Git、GitHub CLI（`gh`）
- Google Chrome（Playwright MCP が使います）

## 1. Claude Code

Claude Code の中で次を実行します。

```
/plugin marketplace add TechnoTUT/skills
/plugin install skills@skills
```

ターミナルからなら `claude plugin marketplace add TechnoTUT/skills` → `claude plugin install skills@skills` です。

- 入ったかどうかは `/mcp`（または `claude mcp list`）で確かめます。`plugin:skills:context7` と `plugin:skills:playwright` が `Connected` になれば成功です。
- スキルは `/skills:git-workflow`・`/skills:pr-review` として使えます。
- 更新は `/plugin marketplace update skills` で取り込めます。

## 2. Copilot（VS Code）・Codex・Antigravity

このリポジトリを clone して、セットアップを実行します。Windows・macOS・Linux で同じコマンドです。

```sh
git clone https://github.com/TechnoTUT/skills.git
cd skills
npm install
npm run setup -- --dry-run   # 何が変わるかを確認するだけ
npm run setup
```

| ツール | 書き込み先 |
| --- | --- |
| Copilot（VS Code・Copilot CLI） | `~/.copilot/mcp-config.json` |
| Codex | `~/.codex/config.toml`、スキルは `~/.agents/skills/` |
| Antigravity | `~/.gemini/config/mcp_config.json`、スキルは `~/.gemini/config/skills/` |

- 設定フォルダがあるツールだけを自動で選びます。`--tools copilot,codex` のように指定もできます。
- **既存の設定は残します。** 書き換えるのは `context7` と `playwright` の項目だけで、書き込む前に `*.bak-<日時>` のバックアップを作ります。
- 同じ名前のスキルを自分で置いている場合は、上書きせずにスキップします。
- astryx の CLI が無ければ `npm i -g @astryxdesign/cli` で入れ、`astryx init --user` でスキルを置きます（`--skip-astryx` で省略）。
- 取り外すときは `npm run setup -- --uninstall` です。
- **このフォルダを移動したら、もう一度 `npm run setup` を実行してください。** Playwright の起動に、このフォルダ内のファイルを使うためです。
- 更新するときは `git pull` → `npm run setup` です。
- 書き終わったら、各ツールを再起動してください。

## 3. 開発中のプロジェクトに AGENTS.md を置く

```sh
node <skills のパス>/scripts/init-project.mjs <プロジェクトのパス>
```

リポジトリの remote によって、動きが変わります。

### 通常のリポジトリ

- ルートに `AGENTS.md` の雛形を作ります。`<...>` の部分をプロジェクトに合わせて書き換え、commit してください。
- `.gitignore` に `.playwright-mcp/` を追記します。
- Claude Code・Copilot・Codex・Antigravity はどれも `AGENTS.md` を読みます。CLAUDE.md は作りません。
  - プロジェクトに既に `CLAUDE.md` がある場合は、Claude Code がそちらを優先して読みます。`CLAUDE.md` に `@AGENTS.md` の1行を足すよう案内を表示します（既存のファイルは変更しません）。

### mikawa-pbl/pbl-app-*（チーム単位のモノレポ）

チームという概念があるのは、このリポジトリだけです。`--team` に `teams/` 内のフォルダ名を指定します。

```sh
node <skills のパス>/scripts/init-project.mjs . --team invtechno --team-label InvTechno
```

- `teams/<team>/AGENTS.md` が無ければ、チーム用の雛形（メンバー・役割・編集範囲・ブランチ規則）を作ります。既にあれば変更しません。
- ルートには `teams/<team>/AGENTS.md` を読むよう案内するだけの `AGENTS.md` を作り、`.git/info/exclude` で Git の対象外にします。共通部分（ルートの `.gitignore` など）は変更しません。
- InvTechno の `setup_agent.py` で作った案内が既にあれば、そのまま使います。
- スキルは、pbl-app では `references/pbl-app.md`（`<Team>/mmdd-dev/<user>` → `<Team>/mmdd` → main、`[<Team>]` の接頭辞など）も読むように書いてあります。

どちらの場合も、既存のファイルは上書きせず、2回実行しても結果は変わりません。

## 動作確認

```sh
npm run smoke:playwright   # Playwright MCP が動くか（PASS と出れば成功）
```

新しい端末（特に Windows・macOS）で初めて入れたら、次を確かめて結果を共有してください。

- [ ] `npm run setup` が成功し、各ツールの MCP 一覧に context7 と playwright が出る
- [ ] `npm run smoke:playwright` が PASS
- [ ] Claude Code で `/mcp` に `plugin:skills:*` が `Connected` と出る
- [ ] エージェントに「PR を作る前の確認をして」と頼み、pr-review の手順に沿って動く

## メンテナンス

| ファイル | 役割 |
| --- | --- |
| `servers.json` | MCP サーバの定義（唯一の正本） |
| `package.json` の devDependencies | stdio サーバのバージョンの正本（例: `@playwright/mcp`）。完全固定で書く |
| `.mcp.json` | Claude Code 用。`npm run generate` で生成して commit する。手で編集しない |
| `bin/npx-launch.mjs` | stdio サーバの起動。Windows で `npx` を直接起動すると失敗することがあるため、node から起動する |
| `skills/` | 共通スキル。pbl-app 用の手順は各スキルの `references/pbl-app.md` |
| `templates/` | AGENTS.md の雛形 |
| `scripts/` | 生成・セットアップ・init-project・確認用のスクリプト |

- サーバを足す・変えるときは、`servers.json`（と必要なら `package.json`）を編集して `npm run generate` を実行し、`.mcp.json` も一緒に commit します。
- Dependabot が `@playwright/mcp` を更新する PR は、`.mcp.json` が古いままなので CI の `npm run check` が失敗します。その PR のブランチで `npm run generate` を実行し、commit してください。
- push の前に `npm run check` と `npm test` を実行してください。CI は Ubuntu・Windows・macOS で同じ確認と Playwright の接続確認を行います。

## 今後の予定

- 進捗記録・日報・テストのスキル（InvTechno の progress-tracking・reporting・testing をもとにする）
- `gh` / `git` の読み取り系コマンドの権限許可のテンプレート（プラグインでは権限を配れないため、プロジェクトの `.claude/settings.json` 用に用意する）
