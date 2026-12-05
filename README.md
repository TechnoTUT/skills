# TechnoTUT/skills

TechnoTUT で開発するときの AI エージェント（Claude Code / VS Code Copilot / Codex / Antigravity）の設定を、まとめて入れるためのリポジトリです。

| 入るもの | 内容 |
| --- | --- |
| MCP サーバ | **Context7**（ライブラリの最新ドキュメント。API キーなし）、**Playwright**（ブラウザ操作。[使い方](docs/playwright.md)） |
| スキル | **git-workflow**（ブランチ準備・コミット・push）、**pr-review**（PR 前のセルフレビュー・PR 本文・issue の紐付け）、**yomiyasu**（[nanaism/yomiyasu](https://github.com/nanaism/yomiyasu)。AI が書いた日本語を自然な日本語に推敲する） |
| astryx | デザインシステムの CLI（`@astryxdesign/cli`）とスキル |
| AGENTS.md の雛形 | 開発中のプロジェクトに置く、エージェント向けの入口 |
| PR・issue のテンプレート | tut-cc/murchace をもとにした PR 本文・バグ報告・機能要望の雛形（init-project が置く） |
| シークレットの読み取り禁止 | `.env`・鍵・認証情報をエージェントに読ませない設定（[詳細](#シークレットを読ませない設定)） |
| サークル固有（TechnoTUT/* のリポジトリだけ） | **technotut-network-docs**（[TechnoTUT Network のドキュメント](https://network.technotut.net/service/mcp/)を検索する MCP）、**Cloudflare**（[cloudflare/skills](https://github.com/cloudflare/skills) のプラグインと MCP）、**Kubernetes**（[containers/kubernetes-mcp-server](https://github.com/containers/kubernetes-mcp-server)。削除などの破壊的な操作と Secret の参照を禁止）、`circle/skills/` のスキル |

GitHub は MCP ではなく `gh` コマンドで扱います。[GitHub CLI](https://cli.github.com/) を入れ、`gh auth login` で認証しておきます。

内容の多くは、InvTechno チーム（mikawa-pbl/pbl-app-2026）が AI 駆動開発で試した運用をもとにしています。

## 必要なもの

- Node.js 20 以上（LTS 推奨）
- Git、GitHub CLI（`gh`）
- Google Chrome（Playwright MCP が使います）

## 1. Claude Code

Claude Code の中で次を実行します。

```
/plugin marketplace add TechnoTUT/skills
/plugin install technotut@skills
```

ターミナルからなら `claude plugin marketplace add TechnoTUT/skills` → `claude plugin install technotut@skills` です。

- 入ったかどうかは `/mcp`（または `claude mcp list`）で確かめます。`plugin:technotut:context7` と `plugin:technotut:playwright` が `Connected` になれば成功です。
- スキルは `/technotut:git-workflow`・`/technotut:pr-review` として使えます。
- **自動更新をオンにします。** GitHub のマーケットプレイスは、既定では自動更新がオフです。`/plugin` → Marketplaces → `skills` を選び、auto-update をオンにします。オフのままなら、`/plugin marketplace update skills` で手動で取り込みます。
- プラグインには版番号を付けていないので、main への commit がそのまま更新として届きます。
- **yomiyasu** は別のマーケットプレイスのプラグインです。下の `npm run setup` を実行すると、`~/.claude/settings.json` へのマーケットプレイス（自動更新オン）の登録と `yomiyasu@yomiyasu` の導入まで済みます（`--skip-plugins` で省略）。手で入れるなら `/plugin marketplace add nanaism/yomiyasu` → `/plugin install yomiyasu@yomiyasu` です。
- TechnoTUT のリポジトリでは、init-project が `.claude/settings.json` にマーケットプレイス（自動更新オン）とプラグインを登録します。そのリポジトリを開いて信頼すれば、導入と自動更新の設定が済みます。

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
- **既存の設定は残します。** 書き換えるのは `context7` と `playwright` の項目だけで、各自が付けた API キー（`headers` など）は引き継ぎます。書き込む前に `*.bak-<日時>` のバックアップを作ります。
- スキルは、このリポジトリの `skills/` と yomiyasu（`~/.cache/technotut-skills/` に clone して取り込む）を置きます。同じ名前のスキルを自分で置いている場合は、上書きせずにスキップします。
- astryx の CLI が無ければ `npm i -g @astryxdesign/cli` で入れ、`astryx init --user` でスキルを置きます（`--skip-astryx` で省略）。
- 取り外すときは `npm run setup -- --uninstall` です。
- **このフォルダを移動したら、もう一度 `npm run setup` を実行します。** Playwright の起動に、このフォルダ内のファイルを使うためです。
- 更新は `git pull` だけで反映されます（Playwright MCP の版などは、起動のたびに `package.json` から読みます）。サーバやスキルが増えたとき、yomiyasu のスキルを新しくしたいときは `npm run setup` も実行します。
- Claude Code と Antigravity CLI には、シークレットを読ませない設定も入れます（[詳細](#シークレットを読ませない設定)）。
- 書き終わったら、各ツールを再起動します。

## 3. 開発中のプロジェクトに AGENTS.md を置く

```sh
node <skills のパス>/scripts/init-project.mjs <プロジェクトのパス>
```

リポジトリの remote によって、動きが変わります。

| remote | 共通のスキル・MCP | サークル固有のスキル・MCP | チーム |
| --- | --- | --- | --- |
| `TechnoTUT/*` | 使う | **使う**（プロジェクト単位で入れる） | なし |
| `mikawa-pbl/pbl-app-*` | 使う | 使わない | あり |
| それ以外 | 使う | 使わない | なし |

### TechnoTUT のリポジトリ

下の「通常のリポジトリ」の内容に加えて、サークル固有の MCP・スキル・プラグインを**そのリポジトリの中に**書き込みます。ユーザー全体の設定には入れないので、他のリポジトリでは無効のままです。

| 書き込み先 | 読むツール | 内容 |
| --- | --- | --- |
| `.claude/settings.json` | Claude Code | プラグイン `technotut@skills`・`technotut-circle@skills`・`cloudflare@cloudflare` とマーケットプレイス（自動更新オン） |
| `.vscode/mcp.json` | VS Code Copilot | http のサーバ（technotut-network-docs・cloudflare） |
| `.codex/config.toml` | Codex（信頼済みのプロジェクトのみ） | 同上 |
| `.agents/mcp_config.json` | Antigravity | 同上 |
| `.agents/skills/<名前>/` | Codex・Antigravity | `circle/skills/` のスキル（あるとき） |

- Claude Code には、サークル固有の MCP とスキルを **technotut-circle プラグイン**で、Cloudflare を Cloudflare 公式のプラグインで届けます。そのリポジトリを開いて信頼すれば導入されます。
- **Kubernetes の MCP は Claude Code だけで使えます。** stdio のサーバで、このリポジトリのランチャーと設定ファイル（`circle/config/kubernetes-mcp-server.toml`）を使うためです。
  - `disable_destructive = true` で削除などの破壊的な操作を無効にし、`Secret` の参照も禁止しています。読み取りだけにしたいときは、各自の判断で `read_only = true` を足します。
  - 接続先は `~/.kube/config` の現在のコンテキストです。操作する前にコンテキストを確かめます。
- 既存の設定は残し、サークル固有の項目だけを追加・更新します。
- 書き込んだファイルを commit すれば、そのリポジトリを使うメンバー全員に届きます。
- ルートの `.mcp.json` は使いません。Claude Code も読むため、プラグインと二重になるからです。
- サークル固有のものを更新したら、各リポジトリで init-project を再実行して commit します（Claude Code はプラグインの更新で届くので不要です）。
- このリポジトリ（TechnoTUT/skills）自身には実行できません。

### 通常のリポジトリ

- ルートに `AGENTS.md` の雛形を作ります。`<...>` の部分はプロジェクトに合わせて書き換え、commit します。
- `.gitignore` に `.playwright-mcp/` を追記します。
- `.github/` に PR と issue のテンプレート（`PULL_REQUEST_TEMPLATE.md`、`ISSUE_TEMPLATE/1-bug-report.md`・`2-feature-request.md`）を置きます。tut-cc/murchace のテンプレートをもとにしています。既にあるファイルは変更しません。
- `.claude/settings.json` に、シークレットを読ませない設定を追記します。commit すれば、`npm run setup` をしていないメンバーにも効きます。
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

## シークレットを読ませない設定

対象は [`secrets.json`](secrets.json) にまとめています（`.env`、`.env.*`、`*.pem`、`*.key`、SSH 鍵、`.npmrc`、`~/.ssh/`、`~/.aws/`、gh のトークンなど）。

| ツール | 入れ方 | 効く範囲 |
| --- | --- | --- |
| Claude Code | `npm run setup` が `~/.claude/settings.json` に、init-project がプロジェクトの `.claude/settings.json` に `permissions.deny` の `Read(...)` を追記 | Read・Edit と、Bash の `cat` などのファイル読み取り（実機で確認） |
| Antigravity | `npm run setup` が `~/.gemini/antigravity-cli/settings.json` に `permissions.deny` の `read_file(...)` を追記 | エージェントのファイル読み取り（`*.pem` などのパターンが効くかは未確認） |
| Codex | 自動では入れない | 権限プロファイル（`[permissions.<名前>.filesystem]` で `"**/.env" = "deny"`）で設定できるが、サンドボックス全体の挙動が変わるため各自で判断する |
| Copilot | 自動では入れない | GitHub の content exclusion（リポジトリ・Organization の設定）で除外できる。TechnoTUT の Organization で設定するのがおすすめ |

- `.env.*` を禁止しているので、`.env.example` も読めません。必要な変数名は AGENTS.md や README に書きます。
- どの設定も完全ではありません。スクリプトがファイルを開く場合や `grep -r` などは止められないことがあります。シークレットはリポジトリに置かず、AGENTS.md の「秘密情報は読まない・書き写さない」も合わせて守ります。
- pbl-app ではルートの `.claude/` が共通部分なので、プロジェクト単位では入れません。各自の `npm run setup` で入れます。
- 取り外しは `npm run setup -- --uninstall`（自分で足したルールは残ります）。`--skip-secrets` で省略できます。

## 動作確認

```sh
npm run smoke:playwright   # Playwright MCP が動くか（PASS と出れば成功）
```

新しい端末（特に Windows・macOS）で初めて入れたら、次を確かめて結果を共有します。

- [ ] `npm run setup` が成功し、各ツールの MCP 一覧に context7 と playwright が出る
- [ ] `npm run smoke:playwright` が PASS
- [ ] Claude Code で `/mcp` に `plugin:technotut:*` が `Connected` と出る
- [ ] エージェントに「PR を作る前の確認をして」と頼み、pr-review の手順に沿って動く

## メンテナンス

| ファイル | 役割 |
| --- | --- |
| `secrets.json` | エージェントに読ませないファイルの一覧 |
| `servers.json` | MCP サーバの定義（唯一の正本）。サークル固有のものには `"scope": "technotut"` を付ける。別のプラグインが Claude Code に入れるものには `"claude": false` を付ける |
| `plugins.json` | 導入する Claude Code プラグイン。`"scope": "global"` は setup がユーザー設定に、`"technotut"` は init-project が TechnoTUT のリポジトリに登録する。`skills` を書くと、そのフォルダのスキルを他のツールにも置く |
| `package.json`・`circle/package.json` の devDependencies | stdio サーバの版の正本（`@playwright/mcp`・`kubernetes-mcp-server`）。完全固定で書く。Dependabot が更新 PR を出す |
| `.mcp.json`・`circle/.mcp.json` | technotut・technotut-circle プラグインの MCP。`npm run generate` で生成して commit する。手で編集しない。版は書かない |
| `bin/mcp-launch.mjs`・`circle/bin/mcp-launch.mjs` | stdio サーバの起動（`node mcp-launch.mjs <パッケージ名> [引数]`）。版を起動のたびに隣の `package.json` から読み、引数の `{root}` をそのフォルダに置き換える。Windows で `npx` を直接起動すると失敗することがあるため、node から起動する。2つは同じ内容にする |
| `circle/config/` | サークル固有のサーバの設定ファイル（Kubernetes） |
| `skills/` | 共通スキル。pbl-app 用の手順は各スキルの `references/pbl-app.md` |
| `circle/skills/` | サークル固有のスキル（[説明](circle/README.md)） |
| `templates/` | AGENTS.md の雛形、`github/` に PR・issue のテンプレート |
| `scripts/` | 生成・セットアップ・init-project・確認用のスクリプト |

- `plugin.json` には `version` を書きません。書くと、その文字列を変えない限り利用者に更新が届かないためです（書かなければ commit の SHA が版になります）。`claude plugin validate` の「版が無い」という警告は意図どおりです。
- **版の更新（Dependabot の PR など）は、マージするだけで反映されます。** `.mcp.json` や各自の設定には版を書いていないので、generate も setup の再実行も要りません。Claude Code はプラグインの更新、その他のツールは `git pull` で新しい版を使います。
- `npm run generate` が必要なのは、`servers.json` でサーバを追加・削除したり、http サーバの URL を変えたりしたときだけです。`.mcp.json`・`circle/.mcp.json` も一緒に commit します（忘れると CI の `npm run check` が失敗します）。
- push の前に `npm run check` と `npm test` を実行します。CI は Ubuntu・Windows・macOS で同じ確認と Playwright の接続確認を行います。

## 今後の予定

- `gh` / `git` の読み取り系コマンドの権限許可のテンプレート（プラグインでは権限を配れないため、プロジェクトの `.claude/settings.json` 用に用意する）
