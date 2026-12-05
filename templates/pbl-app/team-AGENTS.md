# {{Team}} の作業ルール

<!-- TechnoTUT/skills の雛形から作成。<...> の部分をチームに合わせて書き換え、不要な行は消す。 -->

このファイルは `teams/{{team}}/` 以下に適用する。パスは、特に書かない限りリポジトリのルートからの相対パス。

## チーム

| GitHub ユーザー名 | 役割 | 編集範囲（`teams/{{team}}/` 基準） |
| --- | --- | --- |
| <user1> | <DB など> | <models.py、migrations/ など> |
| <user2> | <バックエンド など> | <views.py、urls.py など> |
| <user3> | <フロントエンド など> | <templates/{{team}}/、static/{{team}}/ など> |
| <user4> | <AI 運用 など> | <AGENTS.md、docs/ など> |

- ブランチ: `{{Team}}/mmdd-dev/<user>`（個人）→ `{{Team}}/mmdd`（日次集約）→ main への PR
- コミット・PR・issue のタイトル: `[{{Team}}] 日本語の要約`。ラベル: `{{Team}}`
- チーム向け変更案内: <teams/{{team}}/docs/team_updates.md>

## 作業の入口

- `git status` で既存の変更を守り、着手するタスク・担当・対象ファイルを共有する。
- 作業を始めるときは、チーム向け変更案内のうち自分に関係するものを確認して、短く伝える。
- GitHub ユーザー名は `gh api user --jq .login` で取得し、上の表のメンバーと大文字・小文字を区別せずに照合する。一致すれば本人として扱う。取得できない・一致しないときだけ会話で確認する。
- 実装や仕様を変えるときは、<企画・要件・決定事項の文書> のうち関係するものを読む。

## 必要な手順だけ読む

| 場面 | 読むスキル |
| --- | --- |
| ブランチ準備、コミット・push、日次集約・マージ | `git-workflow`（pbl-app 用の手順を含む） |
| PR を作る前・再レビュー前、外部レビュー、PR 本文・issue | `pr-review`（pbl-app 用の補足を含む） |
| コードを書く・直す | `code-style` |
| 変更を検証する、テストを設計・追加する | `testing`（pbl-app 用の補足を含む） |
| 設計の判断を記録する | `design-doc` |
| 進捗の記録、活動メモの作成 | `progress-report`（pbl-app 用の補足を含む） |
| 日本語の文章（ドキュメント・PR・コミットメッセージ・画面の文言）を書く | `writing-style` |
| 画面・コンポーネントを作る・直す | `ui-style` |

スキルの場所: Claude Code ではプラグインの `technotut:git-workflow` などとして、Codex・Antigravity ではユーザーのスキルとして入っている。見つからない場合は `gh api repos/TechnoTUT/skills/contents/skills/<名前>/SKILL.md -H "Accept: application/vnd.github.raw"` で読む。

## Git と記録の基本

- コミット・push・マージ・PR の操作は、明示的に指示された範囲で行う。main への直接 push と force push は禁止。
- 他人の未コミットの変更や個人の記録を、依頼や引き継ぎなしに変更しない。
- 記録の時刻は実際の時刻を取得して JST で書く。担当・成果・検証の成功を推測で書かない。未実行のものは未実行と書く。

## 確認コマンド

PR を共有する前に、リポジトリのルートで実行する。

```sh
<例: uv run python manage.py check>
<例: uv run pytest teams/{{team}}>
```

## 参照・編集する範囲

- 編集するのは `teams/{{team}}/` の中だけ。報告書の作成を頼まれたときだけ `reports/{{Team}}/` も対象にする。
- 他チームの `teams/`・`reports/` は探索・参照・編集の対象から外す。検索は `rg <語> teams/{{team}}` のように範囲を絞る。
- `pbl_project/`、ルートの `templates/`、`manage.py`、依存関係のファイル、`.github/` などの共通部分は編集しない。変更が必要なら理由を報告する。
- `.env`・認証情報・個人情報は探索の対象にせず、文書・ログ・レポートに書き写さない。
- Playwright MCP の出力（`.playwright-mcp/`）は Git に入れない。ブラウザ操作には合成データだけを使う。
