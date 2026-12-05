# テスト: pbl-app の補足

mikawa-pbl/pbl-app-* 用の補足。チームの `teams/<team>/AGENTS.md` に検証コマンドがあれば、それを正本とする。以下の `<team>` はフォルダ名を表す。例: `invtechno`

## 実行の範囲

- チームのテスト\
  通常はチームの範囲のみを実行する。例: `uv run python manage.py check`、`uv run pytest teams/<team>`
- 全チームのテスト\
  依頼された場合か、共通部分への影響を調整済みの場合のみ実行する。
- マイグレーション\
  モデルを変更した場合のみ、自チームのアプリを対象に生成と確認を行う。例: `uv run python manage.py makemigrations <team> --check --dry-run`。全体のマイグレーションの生成や、他チームの DB への適用は行わない。

## 記録

- 検証結果の記録\
  完了条件を満たしたことと検証結果を、個人の進捗の記録に残してから TODO を完了にする。記録の方法は [進捗報告の pbl-app 用の補足](../../progress-report/references/pbl-app.md) に従う。
- テスト計画\
  チームにテスト計画の文書があれば、テストを設計する前に読む。観点の ID や優先度はそれに合わせる。
