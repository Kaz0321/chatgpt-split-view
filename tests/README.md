# テストと品質保証

このリポジトリのテスト入口です。ディレクトリ名は既存コードとPlaywrightの慣例に合わせて `tests/` に統一します。

| 配置 | 用途 |
| --- | --- |
| `*.test.cjs` | Nodeの単体・回帰試験 |
| `browser/` | ローカルChromiumと拡張の結合試験・fixture |
| `live/` | 専用アカウントを使う実サイト受入れの実装 |
| `helpers/` | 共通補助コード |
| [docs/](docs/README.md) | QA手順・受入れ条件 |
| [qa/](qa/README.md) | 要件・必須ケース・受入れ形式の入力台帳 |

実行: `npm test`（Node）、`npm run test:browser`（ローカルブラウザー）、`npm run qa:ci`（自動ゲート）。前提と結果の読み方は [QA運用手順](docs/qa-runbook.md) を参照してください。

共通の実行スクリプトは `scripts/qa/`、生成ログとprivate証拠は無視対象の `artifacts/` に置きます。公開用に整形した結果だけを `artifacts/qa/public/` へ出力し、raw report・traceは実行IDごとの領域に保持します。要件・必須ケース・aliasはsuite hashに含めます。固定証拠内の旧パスは実施時点の記録として保持します。

構成の参考: [Playwright公式のtestsディレクトリ設定](https://playwright.dev/docs/test-configuration)。
