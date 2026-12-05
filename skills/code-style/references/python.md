# コードのスタイル: Python・Django

[共通の規約](../SKILL.md) に加えて適用する。プロジェクトに `pyproject.toml` の Ruff・pytest の設定や、mypy・pyright の設定があれば、それに従う。

## 整形と静的解析

| 用途 | ツール | コミット前の確認 |
| --- | --- | --- |
| 整形 | Ruff | `uv run ruff format --check .` |
| 静的解析 | Ruff | `uv run ruff check .` |
| 型の検査 | pyright | `uv run pyright` |
| テスト | pytest | `uv run pytest` |

- 依存関係の管理\
  uv を使い、`pyproject.toml` と `uv.lock` をコミットする。`pip install` で環境に直接入れない。コマンドは `uv run` を付けて、プロジェクトの環境で実行する。
- 設定\
  Ruff の設定は `pyproject.toml` の `[tool.ruff]` に書く。新規に導入する場合は既定の設定から始める。
- 型の検査\
  プロジェクトに型の検査の設定がない場合は、新規に導入しない。エディタの pyright の警告は、変更した箇所のみ解消する。
- 警告の抑止\
  `# noqa` と `# type: ignore` は `# noqa: E501` のように対象のルールを限定する。理由は直前の行にコメントで書く。

## 書き方

- 型ヒント\
  関数の引数と戻り値に型ヒントを書く。組み込みの `list[str]`・`X | None` の形式を使う。`Any` は外部の値を受け取る境界に限定する。
- データの受け渡し\
  複数の値をまとめて渡す場合は、辞書やタプルではなく `dataclass` を使う。
- 例外\
  `except:` と `except Exception:` で握りつぶさない。捕捉する例外の型を限定する。
- パス・文字列\
  パスは `pathlib.Path` で扱う。文字列の組み立ては f-string を使う。ログの出力は `print` ではなく `logging` を使う。

## Django

- 設定\
  秘密情報と環境ごとの値は `settings.py` に直接書かず、環境変数から読む。`DEBUG = True` を本番の設定に残さない。
- モデルとマイグレーション\
  モデルを変更したら `makemigrations` でマイグレーションを生成し、モデルの変更と同じコミットに含める。適用済みのマイグレーションは編集しない。
- クエリ\
  ループの中でクエリを発行しない。関連先を参照する場合は `select_related`・`prefetch_related` を使う。生の SQL は ORM で書けない場合に限り、値は必ずパラメータで渡す。
- 入力の検証\
  利用者の入力は Form・ModelForm、API の場合はシリアライザで検証する。`request.POST` の値を検証せずに使わない。
- 確認\
  コミットの前に `uv run python manage.py check` を実行する。
