# TechnoTUT/skills

TechnoTUT の開発で使う AI エージェントの設定を一括で導入します。対象は Claude Code・VS Code Copilot・Codex・Antigravity です。

| 導入対象 | 内容 |
| --- | --- |
| Model Context Protocol (MCP) サーバ | Context7・Playwright。pbl-app では django-ai-boost も使用 |
| スキル | git-workflow・pr-review・testing・design-doc・progress-report・code-style・writing-style・ui-style・yomiyasu |
| 外部のスキル | brainstorming・writing-plans・systematic-debugging・verification-before-completion・subagent-driven-development・software-architecture・prompt-engineering・canvas-design |
| 言語サーバー | Claude Code の LSP プラグイン rust-analyzer-lsp・gopls-lsp・typescript-lsp・pyright-lsp と、その本体 |
| astryx | デザインシステムの CLI `@astryxdesign/cli` とスキル |
| AGENTS.md の雛形 | 開発中のプロジェクトに配置する、エージェント向けの入口 |
| PR・issue のテンプレート | PR 本文・バグ報告・機能要望の雛形 |
| シークレットの読み取り禁止 | `.env`・鍵・認証情報をエージェントに読ませない設定 |
| 確認なしで実行するコマンド | テスト・整形・gh の読み取りなどを、Claude Code で確認なしに実行させる設定 |
| サークル固有 | technotut-network-docs・Cloudflare・Kubernetes |

GitHub は MCP ではなく `gh` コマンドで操作します。[GitHub CLI](https://cli.github.com/) をインストールし、`gh auth login` で認証します。

内容の多くは、InvTechno チームが mikawa-pbl/pbl-app-2026 の AI 駆動開発で検証した運用に基づいています。

## 動作環境

- Node.js 20 以上\
  LTS 推奨
- Git・GitHub CLI `gh`
- Google Chrome\
  Playwright MCP で使用
- Rust の rustup・Go\
  言語サーバーの導入に使用。未導入の言語は省略

## 1. Claude Code

Claude Code で次のコマンドを実行します。

```
/plugin marketplace add TechnoTUT/skills
/plugin install technotut@skills
```

ターミナルでは `claude plugin marketplace add TechnoTUT/skills` → `claude plugin install technotut@skills` を実行します。

- 導入結果の確認\
  `/mcp` または `claude mcp list` で確認します。`plugin:technotut:context7` と `plugin:technotut:playwright` が `Connected` と表示されれば成功です。
- スキルの使用\
  `/technotut:git-workflow` のように、`technotut:` に続けてスキル名を指定して使用できます。
- **自動更新の有効化**\
  GitHub のマーケットプレイスは、既定では自動更新が無効です。`/plugin` → Marketplaces → `skills` を選択し、auto-update を有効にします。無効のままの場合は、`/plugin marketplace update skills` で手動で更新します。
- 版番号なし\
  プラグインには版番号を付与していません。main への commit がそのまま更新として配信されます。
- yomiyasu の導入\
  yomiyasu は別のマーケットプレイスのプラグインです。後述の `npm run setup` が、マーケットプレイスの登録と `yomiyasu@yomiyasu` のインストールまで実行します。登録先は `~/.claude/settings.json` で、自動更新も有効化します。手動で導入する場合は `/plugin marketplace add nanaism/yomiyasu` → `/plugin install yomiyasu@yomiyasu` を実行します。
- 言語サーバーと外部のスキル\
  プラグインでは配布できないため、後述の `npm run setup` が導入します。詳細は[言語サーバー](#言語サーバー)と[外部のスキル](#外部のスキル)を参照します。
- TechnoTUT のリポジトリでの導入\
  init-project が `.claude/settings.json` にマーケットプレイスとプラグインを登録します。そのリポジトリを開いて信頼すると、導入と自動更新の設定が完了します。

## 2. Copilot・Codex・Antigravity

このリポジトリを clone し、セットアップを実行します。コマンドは Windows・macOS・Linux で共通です。

```sh
git clone https://github.com/TechnoTUT/skills.git
cd skills
npm install
npm run setup -- --dry-run   # 変更内容の確認のみ
npm run setup
```

| ツール | 書き込み先 |
| --- | --- |
| VS Code Copilot・Copilot CLI | `~/.copilot/mcp-config.json` |
| Codex | `~/.codex/config.toml`。スキルは `~/.agents/skills/` |
| Antigravity | `~/.gemini/config/mcp_config.json`。スキルは `~/.gemini/config/skills/` |

- 対象ツールの選択\
  設定フォルダが存在するツールのみを自動で選択します。`--tools copilot,codex` のように明示的に指定することもできます。
- 既存の設定の保持\
  更新するのは `context7` と `playwright` の項目のみです。各自が設定した API キーなどの `headers` は引き継ぎます。書き込む前に `*.bak-<日時>` のバックアップを作成します。
- スキルの配置\
  このリポジトリの `skills/`・yomiyasu・外部のスキルを配置します。yomiyasu と外部のスキルは `~/.cache/technotut-skills/` に取得して取り込みます。同じ名前のスキルが既にある場合は、上書きせずにスキップします。
- astryx の導入\
  CLI が未導入の場合は、`npm i -g @astryxdesign/cli` でインストールし、`astryx init --user` でスキルを配置します。`--skip-astryx` で省略できます。
  - npm のグローバルのインストール先に書き込み権限がない場合は、sudo を使わずに `~/.local` にインストールします。Linux・macOS の `/usr/local` が該当します。
  - `~/.local/bin` が PATH に含まれていない場合は、設定方法を表示します。
- 言語サーバーの導入\
  Claude Code がある場合は、LSP プラグインの本体も導入します。`--skip-lsp` で省略できます。
- 再実行時の動作\
  2回目以降の実行では、変更のない設定ファイルとスキルは更新しません。
- アンインストール\
  `npm run setup -- --uninstall` で実行します。
- **フォルダの移動後は再実行**\
  Playwright の起動に、このフォルダ内のファイルを使用します。フォルダを移動した場合は `npm run setup` を再実行します。
- 更新\
  `git pull` のみで反映されます。Playwright MCP の版は、起動のたびに `package.json` から読み込みます。サーバやスキルの追加時と、yomiyasu のスキルの更新時には、`npm run setup` も実行します。
- シークレットの読み取り禁止\
  Claude Code と Antigravity CLI には、シークレットの読み取り禁止の設定も追加します。詳細は[シークレットの読み取り禁止](#シークレットの読み取り禁止)を参照します。
- ツールの再起動\
  設定の書き込み後に、各ツールを再起動します。

## 言語サーバー

Claude Code の公式マーケットプレイス claude-plugins-official の LSP プラグインを使用します。エージェントが定義へのジャンプ・参照の検索・型エラーの取得を言語サーバーで実行できるようになります。プラグインは本体を PATH から起動するため、`npm run setup` が本体も導入します。

| プラグイン | 本体 | 導入方法 |
| --- | --- | --- |
| rust-analyzer-lsp | rust-analyzer | `rustup component add rust-analyzer`。rustup がない場合は省略 |
| gopls-lsp | gopls | `go install golang.org/x/tools/gopls@latest`。Go がない場合は省略 |
| typescript-lsp | typescript-language-server | `npm i -g typescript-language-server typescript`。書き込み権限がない場合は `~/.local` |
| pyright-lsp | pyright-langserver | `npm i -g pyright`。pbl-app の Django などの Python 用。書き込み権限がない場合は `~/.local` |

- 対象は Claude Code のみ  VS Code の Copilot と Antigravity は、エディタの言語機能を使用します。
- 未導入の言語  Rust や Go を後から導入した場合は、`npm run setup` を再実行します。
- PATH の設定  gopls は `$(go env GOPATH)/bin` に導入されます。PATH に含まれていない場合は、設定方法を表示します。

## 外部のスキル

他のリポジトリで公開されているスキルを、[`external-skills.json`](external-skills.json) で指定した版に固定して導入します。ライセンスの都合で、このリポジトリには複製しません。`npm run setup` が各自の環境に取得し、Claude Code の `~/.claude/skills/` と、Codex・Antigravity のスキルのフォルダに配置します。

| スキル | 内容 | 出所 | ライセンス |
| --- | --- | --- | --- |
| natural-japanese | AIが作成した日本語のPR本文をクイックモードで推敲する | coji/natural-japanese | MIT |
| brainstorming | 質問と案の比較で、曖昧な構想を設計にまとめる | obra/superpowers | MIT |
| writing-plans | 設計をもとに、小さなタスクに分けた実装計画を書く | obra/superpowers | MIT |
| systematic-debugging | 原因を特定してから修正する、不具合の調査の手順 | obra/superpowers | MIT |
| verification-before-completion | 完了と報告する前に、検証のコマンドを実行して結果を確かめる | obra/superpowers | MIT |
| subagent-driven-development | タスクごとにサブエージェントを起動し、間にレビューを挟んで実装する | NeoLabHQ/context-engineering-kit | GPL-3.0 |
| software-architecture | Clean Architecture・SOLID などの設計の指針 | NeoLabHQ/context-engineering-kit | GPL-3.0 |
| prompt-engineering | コマンド・スキル・サブエージェント向けのプロンプトの書き方 | NeoLabHQ/context-engineering-kit | GPL-3.0 |
| canvas-design | ポスターなどの静止画を PNG・PDF で作成する | anthropics/skills | Apache-2.0 |

- 外部のスキルの言語  本文は上流の言語のまま導入します。このリポジトリの規約と食い違う場合は、プロジェクトの AGENTS.md と自前のスキルを優先します。
- executing-plans は導入しない  writing-plans が案内する実行方法のうち、executing-plans は superpowers 版の subagent-driven-development のスクリプトを前提にします。導入している subagent-driven-development は NeoLabHQ 版で、名前も重なるため導入しません。計画は subagent-driven-development か、通常のエージェントの作業で実行します。
- software-architecture は廃止前の版  上流では2026年3月にスキルから rules に移行しました。廃止の直前の版に固定しています。
- name の変更  SKILL.md の name をフォルダ名に合わせて導入します。上流の name が `ddd:software-architecture` のようにプラグイン名を含む場合があるためです。

## 3. プロジェクトへの AGENTS.md の配置

```sh
node <skills のパス>/scripts/init-project.mjs <プロジェクトのパス>
```

リポジトリの remote によって、処理内容が異なります。

| remote | 共通のスキル・MCP | サークル固有のスキル・MCP | チーム |
| --- | --- | --- | --- |
| `TechnoTUT/*` | 使用 | プロジェクト単位で使用 | なし |
| `mikawa-pbl/pbl-app-*` | 使用 | 不使用 | あり |
| その他 | 使用 | 不使用 | なし |

### TechnoTUT のリポジトリ

後述の「通常のリポジトリ」の処理に加えて、サークル固有の MCP・スキル・プラグインをそのリポジトリの中に書き込みます。ユーザー全体の設定には追加しないため、他のリポジトリでは無効のままです。

| 書き込み先 | 対象のツール | 内容 |
| --- | --- | --- |
| `.claude/settings.json` | Claude Code | プラグイン `technotut@skills`・`technotut-dev@skills`・`cloudflare@cloudflare` と、自動更新を有効にしたマーケットプレイス |
| `.vscode/mcp.json` | VS Code Copilot | HTTP のサーバ technotut-network-docs・cloudflare |
| `.codex/config.toml` | Codex | 同上。Codex は信頼済みのプロジェクトでのみ読み込みます |
| `.agents/mcp_config.json` | Antigravity | 同上 |
| `.agents/skills/<名前>/` | Codex・Antigravity | `dev/skills/` のスキル。存在する場合のみ |

- Claude Code への配信\
  サークル固有の MCP とスキルを technotut-dev プラグインで、Cloudflare を Cloudflare 公式のプラグインで配信します。そのリポジトリを開いて信頼すると導入されます。
- Kubernetes の MCP は Claude Code 専用\
  stdio のサーバであり、このリポジトリのランチャーと設定ファイル `dev/config/kubernetes-mcp-server.toml` を使用するためです。
  - `disable_destructive = true` で削除などの破壊的な操作を無効化し、`Secret` の参照も禁止しています。読み取り専用にする場合は、各自の判断で `read_only = true` を追加します。
  - 接続先は `~/.kube/config` の現在のコンテキストです。操作の前にコンテキストを確認します。
- 既存の設定の保持\
  サークル固有の項目のみを追加・更新します。
- メンバーへの反映\
  書き込んだファイルを commit すると、そのリポジトリを使用する全メンバーに反映されます。
- ルートの `.mcp.json` は不使用\
  Claude Code も読み込むため、プラグインと重複します。
- サークル固有の設定の更新\
  各リポジトリで init-project を再実行して commit します。Claude Code にはプラグインの更新で配信されるため、再実行は不要です。
- 実行できないリポジトリ\
  このリポジトリ TechnoTUT/skills 自体には実行できません。

### 通常のリポジトリ

- AGENTS.md の作成\
  ルートに `AGENTS.md` の雛形を作成します。`<...>` の部分をプロジェクトに合わせて編集し、commit します。
- .gitignore への追記\
  `.gitignore` に `.playwright-mcp/` を追記します。
- PR・issue のテンプレートの配置\
  `.github/` に `PULL_REQUEST_TEMPLATE.md`・`ISSUE_TEMPLATE/1-bug-report.md`・`ISSUE_TEMPLATE/2-feature-request.md` を配置します。tut-cc/murchace のテンプレートに基づいています。既存のファイルは変更しません。
- シークレットの読み取り禁止\
  `.claude/settings.json` に設定を追記します。commit すると、`npm run setup` を実行していないメンバーにも適用されます。
- 確認なしで実行するコマンド\
  `.claude/settings.json` の `permissions.allow` と `permissions.ask` に追記します。詳細は[確認なしで実行するコマンド](#確認なしで実行するコマンド)を参照します。
- CLAUDE.md は作成しない\
  Claude Code・Copilot・Codex・Antigravity はいずれも `AGENTS.md` を読み込みます。
  - 既に `CLAUDE.md` があるプロジェクトでは、Claude Code はそちらを優先して読み込みます。この場合は、`CLAUDE.md` に `@AGENTS.md` の1行を追加するよう案内を表示します。既存のファイルは変更しません。

### mikawa-pbl/pbl-app-*

pbl-app はチーム単位のモノレポで、チームという概念を持つのはこのリポジトリのみです。`--team` に `teams/` 内のフォルダ名を指定します。

```sh
node <skills のパス>/scripts/init-project.mjs . --team invtechno --team-label InvTechno
```

- チームの AGENTS.md\
  `teams/<team>/AGENTS.md` が存在しない場合は、チーム用の雛形を作成します。雛形にはメンバー・役割・編集範囲・ブランチ規則の欄があります。既に存在する場合は変更しません。
- ルートの AGENTS.md\
  `teams/<team>/AGENTS.md` への案内のみを記載した `AGENTS.md` を作成し、`.git/info/exclude` で Git の管理対象外にします。ルートの `.gitignore` などの共通部分は変更しません。
- 既存の案内の利用\
  InvTechno の `setup_agent.py` で作成した案内が既にあれば、それを使用します。
- Django の MCP\
  [django-ai-boost](https://github.com/vintasoftware/django-ai-boost) を、ローカル専用の設定ファイルに追加します。モデル・URL・設定・マイグレーションを読み取り専用で参照できます。
  - 書き込み先は `.mcp.json`・`.vscode/mcp.json`・`.codex/config.toml`・`.agents/mcp_config.json` で、`.git/info/exclude` で管理対象外にします。Git で追跡されているファイルには書き込みません。
  - `uv run --with` で起動するため、pbl-app の依存関係は変更しません。uv が必要です。
  - 設定の値はマスクされずに返ります。本番の環境変数を設定した環境では使用しません。
- 確認なしで実行するコマンド\
  ルートの `.claude/settings.json` は共通部分のため、各自の環境だけに効く `.claude/settings.local.json` に追記し、`.git/info/exclude` で管理対象外にします。Git で追跡されている場合は書き込みません。共通のルールに加えて、`manage.py check`・`manage.py test` と Django の MCP を許可します。
- pbl-app 用の手順\
  各スキルは、pbl-app では `references/pbl-app.md` も読み込みます。ここには `<Team>/mmdd-dev/<user>` → `<Team>/mmdd` → main のブランチ運用や、`[<Team>]` の接頭辞などを記載しています。

いずれの場合も既存のファイルは上書きせず、2回実行しても結果は変わりません。

## 確認なしで実行するコマンド

Claude Code が確認を求めずに実行するコマンドとツールを、[`permissions.json`](permissions.json) で定義しています。プラグインでは権限を配布できないため、init-project がプロジェクトの設定に書き込みます。

| 種類 | 例 |
| --- | --- |
| gh の読み取り | `gh pr view`・`gh pr diff`・`gh pr checks`・`gh issue view`・`gh run view` |
| 作業ブランチの操作 | `git switch -c`・`git add`・`git commit` |
| テスト・整形・静的解析 | `npm test`・`npx prettier`・`uv run pytest`・`uv run ruff`・`go test`・`cargo clippy` |
| MCP の読み取り | Context7 のすべてのツール、Playwright のページの表示・スナップショット・スクリーンショット・ログの取得 |

- amend は毎回確認\
  `git commit` は許可しますが、`--amend` を含む場合は ask のルールで毎回確認します。Claude Code は ask を allow より先に評価します。引数の先頭・途中・末尾の `--amend` に一致させています。git が受け付ける `--amen` のような省略形は対象外です。
- 最初から許可されているもの\
  `git status`・`git diff`・`git log` などの読み取り系と、`ls`・`cat`・`grep` は、Claude Code が最初から確認なしで実行します。そのため定義には含めません。
- 含めないもの\
  `git push`・`gh pr create`・`gh pr merge` など共有に関わる操作は、毎回確認します。`gh api` は書き込みもできるため含めません。Playwright のクリックや入力も含めません。
- テストの実行は任意のコードの実行\
  テストや `npm run` のスクリプトは、リポジトリのコードをそのまま実行します。信頼できないリポジトリでは、Claude Code のフォルダの信頼の確認で拒否します。
- シークレットの読み取り禁止が優先\
  Claude Code は deny を allow より先に評価するため、`.env` などは許可したコマンドでも読み取れません。
- 対象は Claude Code のみ\
  Copilot・Codex・Antigravity には適用しません。
- 定義の更新\
  init-project を再実行すると、増えたルールを追記します。定義から削除したルールは、各プロジェクトの設定から自動では削除しません。

## シークレットの読み取り禁止

対象のファイルは [`secrets.json`](secrets.json) で定義しています。`.env`・`.env.*`・`*.pem`・`*.key`・SSH 鍵・`.npmrc`・`~/.ssh/`・`~/.aws/`・gh のトークンなどが該当します。

| ツール | 設定方法 | 適用範囲 |
| --- | --- | --- |
| Claude Code | `npm run setup` が `~/.claude/settings.json` に、init-project がプロジェクトの `.claude/settings.json` に、`permissions.deny` の `Read(...)` を追記 | Read・Edit と、Bash の `cat` などによるファイルの読み取り。実機で確認済み |
| Antigravity | `npm run setup` が `~/.gemini/antigravity-cli/settings.json` に `permissions.deny` の `read_file(...)` を追記 | エージェントによるファイルの読み取り。`*.pem` などのパターンの有効性は未確認 |
| Codex | 自動では設定しない | 権限プロファイル `[permissions.<名前>.filesystem]` に `"**/.env" = "deny"` を記述して設定できる。サンドボックス全体の挙動が変わるため、各自で判断する |
| Copilot | 自動では設定しない | GitHub の content exclusion で除外できる。リポジトリ単位と Organization 単位の設定があり、TechnoTUT の Organization での設定を推奨する |

- `.env.example` も読み込み不可\
  `.env.*` を禁止しているためです。必要な変数名は AGENTS.md や README に記載します。
- 設定は完全ではない\
  スクリプトによるファイルの読み込みや `grep -r` などは防げない場合があります。シークレットはリポジトリに配置せず、AGENTS.md の「秘密情報は読まない・書き写さない」という規則も併せて遵守します。
- pbl-app での設定\
  ルートの `.claude/` が共通部分のため、プロジェクト単位では設定しません。各自の `npm run setup` で設定します。
- 削除と省略\
  削除は `npm run setup -- --uninstall` で実行します。各自が追加したルールは保持します。`--skip-secrets` で設定を省略できます。

## 動作確認

```sh
npm run smoke:playwright   # Playwright MCP の動作確認。PASS と表示されれば成功
```

新しい端末で初めて導入した場合は、次の項目を確認して結果を共有します。Windows・macOS での確認は特に重要です。

- [ ] `npm run setup` が成功し、各ツールの MCP 一覧に context7 と playwright が表示される
- [ ] `npm run smoke:playwright` が PASS になる
- [ ] Claude Code の `/mcp` に `plugin:technotut:*` が `Connected` と表示される
- [ ] エージェントに「PR を作る前の確認をして」と依頼すると、pr-review の手順に従って動作する

## メンテナンス

| ファイル | 役割 |
| --- | --- |
| `secrets.json` | エージェントに読ませないファイルの一覧 |
| `servers.json` | MCP サーバの唯一の定義。サークル固有のサーバには `"scope": "technotut"`、pbl-app 用のサーバには `"scope": "pbl-app"` を付与する。別のプラグインが Claude Code に導入するサーバには `"claude": false` を付与する。`"type": "command"` はランチャーを使わずに起動し、版は args の中で固定する |
| `plugins.json` | 導入する Claude Code プラグイン。`"scope": "global"` は setup がユーザー設定に、`"technotut"` は init-project が TechnoTUT のリポジトリに登録する。`skills` を指定すると、そのフォルダのスキルを他のツールにも配置する。`builtin` は公式のマーケットプレイスで、登録を書き込まない。`lsp` は言語サーバーの本体のコマンド名 |
| `external-skills.json` | 外部のスキル。`ref` はコミットの SHA で固定し、`license` も記述する。`npm run check` が形式を検証する |
| `package.json`・`dev/package.json` の devDependencies | stdio サーバの版の正本。`@playwright/mcp`・`kubernetes-mcp-server` の版を完全に固定して記述する。Dependabot が更新の PR を作成する |
| `.mcp.json`・`dev/.mcp.json` | technotut・technotut-dev プラグインの MCP の設定。`npm run generate` で生成して commit する。手動で編集しない。版は記述しない |
| `bin/mcp-launch.mjs`・`dev/bin/mcp-launch.mjs` | stdio サーバの起動スクリプト。`node mcp-launch.mjs <パッケージ名> [引数]` の形式で起動する。版は起動のたびに同じフォルダの `package.json` から読み込み、引数の `{root}` をそのフォルダのパスに置換する。Windows では `npx` の直接起動が失敗する場合があるため、node から起動する。2つのファイルは同一の内容にする |
| `dev/config/` | サークル固有のサーバの設定ファイル。現在は Kubernetes のみ |
| `skills/` | 共通スキル。pbl-app 用の手順は各スキルの `references/pbl-app.md` に記載する |
| `dev/skills/` | サークル固有のスキル。詳細は [dev/README.md](dev/README.md) |
| `templates/` | AGENTS.md の雛形。`github/` には PR・issue のテンプレート |
| `scripts/` | 生成・セットアップ・init-project・検証のスクリプト |

- `plugin.json` に `version` を記述しない\
  記述すると、その文字列を変更しない限り利用者に更新が配信されません。記述しなければ commit の SHA が版になります。`claude plugin validate` の版がないという警告は意図どおりです。
- 版の更新はマージのみで反映\
  Dependabot の PR などによる版の更新が該当します。`.mcp.json` や各自の設定には版を記述していないため、generate と setup の再実行は不要です。Claude Code はプラグインの更新で、その他のツールは `git pull` で新しい版を使用します。
- `npm run generate` が必要な場合\
  `servers.json` でサーバを追加・削除した場合と、HTTP サーバの URL を変更した場合のみです。`.mcp.json`・`dev/.mcp.json` も併せて commit します。commit を忘れると、継続的インテグレーション (CI) の `npm run check` が失敗します。
- push 前の検証\
  `npm run check` と `npm test` を実行します。CI は Ubuntu・Windows・macOS で同じ検証と Playwright の接続確認を実行します。

- 外部のスキルの更新\
  上流の差分を確認してから `ref` を更新します。スキルはエージェントへの指示とスクリプトを含むため、自動では更新しません。
