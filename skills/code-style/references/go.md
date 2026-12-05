# コードのスタイル: Go

[共通の規約](../SKILL.md) に加えて適用する。プロジェクトに `.golangci.yml` などの設定があれば、それに従う。

## 整形と静的解析

| 用途 | ツール | コミット前の確認 |
| --- | --- | --- |
| 整形 | gofmt | `gofmt -l .` の出力が空であること |
| 静的解析 | go vet・golangci-lint | `go vet ./...`、`golangci-lint run` |
| テスト | go test | `go test -race ./...` |

- 設定\
  golangci-lint を新規に導入する場合は、既定の linter から始める。linter を追加・無効化する場合は理由を設定ファイルにコメントで書く。
- 警告の抑止\
  `//nolint` には対象の linter 名と理由を書く。例: `//nolint:errcheck // 終了処理のため失敗を無視する`

## 書き方

- エラー処理\
  エラーは無視せず、`fmt.Errorf("...: %w", err)` で文脈を付けて返す。判定には `errors.Is`・`errors.As` を使う。`panic` は起動時の設定の誤りなど、回復できない場合のみ使う。
- 並行処理\
  goroutine の終了条件を明確にし、`context.Context` で取り消せるようにする。`context.Context` は関数の最初の引数にする。
- パッケージ\
  パッケージ名は短い小文字の単語にする。`util`・`common` のような意味の薄い名前は避ける。外部に公開しないものは `internal/` に置く。
