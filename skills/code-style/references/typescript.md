# コードのスタイル: TypeScript・React

[共通の規約](../SKILL.md) に加えて適用する。プロジェクトに Prettier・ESLint・`tsconfig.json` の設定があれば、それに従う。画面の見た目は [ui-style](../../ui-style/SKILL.md) に従う。

## 整形と静的解析

| 用途 | ツール | コミット前の確認 |
| --- | --- | --- |
| 整形 | Prettier | `npx prettier --check .` |
| 静的解析 | ESLint と typescript-eslint | `npx eslint .` |
| 型の検査 | TypeScript | `npx tsc --noEmit` |
| テスト | Vitest・Testing Library | `npx vitest run` |

- 設定\
  Prettier は既定の設定で使う。ESLint は flat config の `eslint.config.js` を使い、React の場合は react-hooks のルールも有効化する。
- 型の厳格さ\
  `tsconfig.json` の `strict` を有効化する。
- 警告の抑止\
  `eslint-disable` は対象のルールと行を限定し、理由を書く。ファイル全体での抑止はしない。

## 書き方

- 型\
  `any` を使わない。型が不明な外部の値は `unknown` で受け取り、検証してから使う。API の応答は境界で検証する。
- React\
  関数コンポーネントと hooks で書く。状態は使用する箇所の近くに置き、派生できる値は状態に持たない。`useEffect` は外部との同期のみに使う。
- 非同期処理\
  Promise を放置しない。`await` するか、意図して放置する場合は `void` を付けて理由を書く。
