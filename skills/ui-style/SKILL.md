---
name: ui-style
description: 画面・コンポーネントを作成・修正するとき、色・フォント・余白・レイアウト・状態の表示を決定するときの UI・デザインの指標。画面に関係しない変更には使わない。
---

# UI・デザインのスタイル

プロジェクトにデザインシステムやスタイルガイドがあれば、そちらを優先する。AGENTS.md や docs/ を確認する。ここには、それが存在しない場合の既定値と確認の観点を書く。

## 最初に: 既存の仕組みを使う

1. プロジェクトが採用しているデザインシステム・UI ライブラリ・CSS の方式を確認し、それに合わせる。確認先は package.json、既存のコンポーネント、テーマの定義である。新しいライブラリは指示なく追加しない。
2. 新規に Web UI を作る場合は React を使い、UI には astryx を使う。コンポーネントの選定とテーマは astryx のスキルに従う。既存のプロジェクトが Vue などで作られている場合は、そのフレームワークに合わせる。
3. 色・余白・フォントの値は、CSS 変数やテーマに定義された既存のトークンから選ぶ。値を直接記述しない。

## TechnoTUT のブランド

TechnoTUT の画面・資料では、ブランドカラー **#C7000A** を主要な色として使う。用途によって参考にするものを分ける。

| 用途 | 参考にするもの |
| --- | --- |
| アプリ。ツール・管理画面・業務用の画面 | [TechnoTUT/utone-tuner](https://github.com/TechnoTUT/utone-tuner) の `web/`。実装例を [examples/app-react/](examples/app-react/) に同梱 |
| 見栄えを重視する画面。告知・イベント・紹介ページ | 公式サイト https://technotut.net/。実装例を [examples/site-vue/](examples/site-vue/) に同梱 |

### アプリ

utone-tuner の astryx テーマ `technotut` を使う。plmux・moip-toolkit も同じ外観である。実装例は [examples/app-react/](examples/app-react/) にあり、utone-tuner を読みに行く必要はない。

- ブランドの赤をアクセントにし、背景と枠線は寒色系のスレートの中間色にする。角丸 8px のカードで構成する。
- 既定はライトモードとし、ダークモードへの切り替えを用意する。
- フォントは Inter Variable を使い、日本語はシステムフォントで表示する。

| トークン | ライト | ダーク |
| --- | --- | --- |
| アクセント | `#C7000A` | `#E61E29` |
| ページの背景 `--color-background-body` | `#F8FAFC` | `#020617` |
| カード・面 `--color-background-surface`・`--color-background-card` | `#FFFFFF` | `#0F172A` |
| ポップオーバー `--color-background-popover` | `#FFFFFF` | `#1E293B` |
| 枠線 `--color-border` | `#E2E8F0` | `#1E293B` |

| ファイル | 内容 |
| --- | --- |
| [technotutTheme.ts](examples/app-react/technotutTheme.ts) | テーマの定義 |
| [astryx-themes.js](examples/app-react/astryx-themes.js) | `astryx theme` が生成するテーマの読み込み。`technotut` を既定にしている |
| [main.tsx](examples/app-react/main.tsx) | `Theme` によるテーマの適用と、ライト・ダークの切り替えの保存 |
| [AppShell.tsx](examples/app-react/AppShell.tsx) | ヘッダー・ロゴの切り替え・接続状態の表示・左パネルと本文のレイアウト・カードの構成。utone-tuner の App.tsx から外枠だけを抜粋した |

導入の手順:

1. `technotutTheme.ts` を、プロジェクトの `src/themes/technotut/technotutTheme.ts` に複製する。
2. 依存パッケージ `@astryxdesign/core`・`@astryxdesign/theme-neutral`・`@fontsource-variable/inter`・`@heroicons/react` をインストールする。
3. `astryx theme build src/themes/technotut/technotutTheme.ts` でテーマをビルドする。
4. `astryx-themes.js` と `main.tsx` に倣ってテーマを読み込み、`AppShell.tsx` に倣って画面の外枠を構成する。

### 見栄えを重視する画面

公式サイトの配色に合わせる。黒を基調にし、ブランドの赤で強調する。公式サイトは Nuxt と Tailwind CSS で作られており、実装例は [examples/site-vue/](examples/site-vue/) にある。

| 用途 | 色 | Tailwind のクラス |
| --- | --- | --- |
| ブランドカラー。主要な操作・強調・アクセントの線 | `#C7000A` | `brand` |
| ブランドカラーの明色。暗い背景の上の大きな見出し・ホバー | `#E0202A` | `brand-light` |
| 背景 | `#050505` | `bg-dark` |
| パネル・カード | `#0C0C0C` | `bg-dark-panel` |
| 枠線・区切り線 | 白の 10〜12% | `border-white/10`・`border-dark-border` |
| ダークテーマの本文 | `#FFFFFF`、補助的な文字は `#E5E7EB`・`#9CA3AF` | `text-white` |
| ライトテーマの本文 | `#111827`、補助的な文字は `#374151`・`#6B7280` | `text-gray-900` |

- フォントは、日本語の本文に Noto Sans JP、英字の見出し・ナビゲーション・ボタンに Quicksand を使う。見出しは細字の `font-light` にし、英字のラベルは字間を広げる。
- ボタンや操作部品はピル型の角丸にし、画像・グリッド・区切りは直角にする。
- 公式サイトは本文に灰色 `#C2C2C2` の `text-gray-dim` を使っているが、新しく作る画面では下の「色の使い方」に従って白にする。

| ファイル | 内容 |
| --- | --- |
| [style-guide.md](examples/site-vue/style-guide.md) | 公式サイトのスタイル規約。配色・タイポグラフィ・セクション構造・ボタン・アニメーション |
| [tailwind.config.js](examples/site-vue/tailwind.config.js) | 色・フォント・アニメーションの定義 |
| [assets/css/main.css](examples/site-vue/assets/css/main.css) | 共通ボタン `.common-btn`・見出しの演出 `.block-reveal-mask` などの共通クラス |
| [components/HeaderNav.vue](examples/site-vue/components/HeaderNav.vue)・[FooterNav.vue](examples/site-vue/components/FooterNav.vue) | ロゴを含むヘッダーとフッター |
| [components/SectionHeader.vue](examples/site-vue/components/SectionHeader.vue)・[PageHeader.vue](examples/site-vue/components/PageHeader.vue) | 英字ラベル・大見出し・リード文からなる見出し。前者は [useScrollReveal.ts](examples/site-vue/composables/useScrollReveal.ts) を使う |

公式サイトのコードは MIT ライセンスである。[LICENSE](examples/site-vue/LICENSE) を参照する。

### 色の使い方

- ブランドカラーは強調に限定して使い、広い面を塗りつぶさない。
- 本文は、ダークテーマでは白、ライトテーマでは黒にする。本文に赤を使わない。
- 赤の文字は、どちらのテーマでも 24px 以上の大きな見出しに限定する。
- 黒の背景 `#050505` に対するコントラスト比は、`#C7000A` が 3.3、`#E0202A` が 4.3 で、本文の基準 4.5 に届かない。白の背景に対する `#C7000A` は 6.1 で基準を満たすが、表現を統一するためライトテーマでも本文は黒にする。

### ロゴ

ロゴは [assets/](assets/) に同梱している。再作成・トレース・色の変更はしない。ダークテーマ用とライトテーマ用の2種類があり、背景に合わせて使い分ける。テーマを切り替える画面では両方を用意する。

| ファイル | 用途 | 構成 | 取得元 |
| --- | --- | --- | --- |
| [technotut-logo-dark.svg](assets/technotut-logo-dark.svg) | ダークテーマ・暗い背景 | 白と #C7000A | 公式サイト |
| [technotut-logo-light.svg](assets/technotut-logo-light.svg) | ライトテーマ・明るい背景 | 濃い灰色 #3A3A3A と #C7000A | utone-tuner |
| [technotut-favicon.svg](assets/technotut-favicon.svg) | favicon・アイコン | シンボルのみ。OS の設定に応じて、ライトモードでは灰色、ダークモードでは白で表示される | 公式サイト |

大きさの公式な規定はない。既存の実装に合わせ、高さで指定して幅は `auto` にする。

| 配置 | 高さ | 実装 |
| --- | --- | --- |
| 公式サイトのヘッダー | 40px、画面幅に応じて 48px・56px | `h-10 sm:h-12 md:h-14` |
| 公式サイトのフッター | 40px、画面幅に応じて 48px | `h-10 sm:h-12` |
| アプリのヘッダー | astryx の要素の大きさの 4/3 倍 | `calc(var(--size-element-lg) * 4 / 3)` |

- 縦横比を変えない。`max-width` で縮めず、周囲に十分な余白を確保する。
- 代替テキストは `alt="TechnoTUT"` にする。
- 最新版は、ダークテーマ用を https://technotut.net/images/logo/logo.svg、favicon を https://technotut.net/images/logo/favicon.svg、ライトテーマ用を utone-tuner の `web/public/logo.svg` から取得できる。

## 外観の既定値

- **色:** 主要な操作・成功・警告・エラーのように、意味で使い分ける。TechnoTUT のプロジェクトでは、主要な操作にブランドカラーを使う。エラーの赤とブランドカラーが紛らわしくならないよう、エラーにはアイコンと文言を必ず併用する。色だけで情報を伝えない。
- **文字:** 本文は 16px 相当にし、見出しとの差で階層を表現する。日本語の本文の行間は 1.6〜1.8 程度にする。
- **余白:** 4px または 8px の倍数で統一する。関連の強い要素は近づけ、弱い要素は離す。
- **レイアウト:** スマートフォンのような狭い画面でも崩れないようにする。横スクロールを発生させない。
- **ダークモード:** プロジェクトが対応している場合は、両方の表示を確認する。

## 状態と操作

- 読み込み中・データなし・エラーの状態を必ず実装する。エラーには、発生した事象と次に取るべき操作を書く。
- 操作可能・無効・選択中の各状態を視覚的に区別する。キーボードで操作でき、フォーカスが視認できるようにする。
- 削除のような取り消せない操作の前には確認を表示する。
- 文言は [writing-style](../writing-style/SKILL.md) に従う。

## アクセシビリティ

- 文字と背景のコントラストは WCAG AA を満たす。本文は 4.5:1 以上にする。
- 画像には代替テキスト、フォームの入力欄にはラベルを付ける。見出しは階層の順に使う。

## 動作確認

変更した画面は、可能な限り実際に表示して確認する。Playwright MCP が利用できれば使う。狭い画面幅・エラー状態・長い文字列でも表示が崩れないかを確認する。
