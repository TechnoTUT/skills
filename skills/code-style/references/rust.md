# コードのスタイル: Rust

[共通の規約](../SKILL.md) に加えて適用する。プロジェクトに `rustfmt.toml` や `clippy.toml` があれば、それに従う。

## 整形と静的解析

| 用途 | ツール | コミット前の確認 |
| --- | --- | --- |
| 整形 | rustfmt | `cargo fmt --all -- --check` |
| 静的解析 | Clippy | `cargo clippy --all-targets --all-features -- -D warnings` |
| テスト | cargo test | `cargo test --all-features` |

- 設定\
  rustfmt と Clippy は既定の設定で使う。変更する場合は理由を設定ファイルにコメントで書く。
- 警告の抑止\
  `#[allow(...)]` は対象を最小の範囲に限定し、理由をコメントで書く。クレート全体での抑止はしない。

## 書き方

- エラー処理\
  ライブラリでは `thiserror` などで型付きのエラーを定義し、アプリケーションでは `anyhow` などで文脈を付けて伝える。`unwrap`・`expect` は、テストと、失敗しないことを説明できる箇所のみで使う。`expect` には理由を書く。
- unsafe\
  `unsafe` は必要な箇所に限定し、安全である根拠を `// SAFETY:` のコメントで書く。
- 公開 API\
  公開する型と関数には doc コメント `///` を書く。コメントの言語は共通の規約に従い日本語とする。
