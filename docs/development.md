# 開発手順

リポジトリルートで実行します。[テスト入口](../tests/README.md) と [QA運用手順](../tests/docs/qa-runbook.md) を参照してください。

## セットアップと検査

Node.js 24以上とPython 3を使用します。拡張の実行時npm依存はありません。ブラウザー試験はlockfileに固定されたPlaywrightを使います。

```sh
npm ci
npx playwright install chromium
npm run verify
npm run qa:ci
```

`npm run verify` は構文・manifestとNode回帰試験です。実サイト受入れとは別です。OSの一時領域やキャッシュを変更する必要がある場合は、プロセス限定の環境変数を使用します。

## 構成

| 配置 | 内容 |
| --- | --- |
| `extension/` | MV3の配布・実行ファイル |
| `tests/*.test.cjs` | Node回帰試験 |
| `tests/browser/` | ローカルブラウザーのfixtureと結合試験 |
| `tests/live/` | 専用アカウントによる実サイト受入れ |
| `tests/docs/` | QA手順と検証範囲 |
| `tests/qa/` | QA入力の契約・ケース台帳 |
| `scripts/` | 構文検査、実行、配布のツール |
| `docs/` | 製品・開発文書 |

テストは機能を表す名前にします。版番号や作業日を付けたソースのコピーを残しません。履歴はGitと [更新履歴](changelog.md) で管理します。

## 配布物

```sh
python scripts/package.py
python scripts/package.py --check
```

manifestの版を使ったZIPをignore対象の `dist/` に生成します。実行ファイルはZIP直下、文書はリポジトリの相対配置を保ちます。明示的な許可リストだけを含め、ファイル時刻・モード・順序を固定して同一ソースから同じbytesを生成します。

QA用ZIPは `python scripts/package-qa.py` で生成します。事前に現在の候補の自動検査を完了してください。専用プロファイル、raw画像、個人会話、private実サイト証拠は含めません。

## 作業資材と情報管理

生成ログ、画像、プロファイル、診断結果はignore対象の `artifacts/`、依存関係は `node_modules/` に置きます。個別の調査、端末設定、承認ファイル、一時メモはプロジェクトのリポジトリ外作業領域に置きます。

端末のユーザー名・絶対パス、認証情報、アカウントデータ、個人会話をGit管理対象へ記録しません。追加前に `git status --short` と `git check-ignore` を確認してください。ignoreは既に追跡されているファイルには適用されません。

## 実装上の境界

拡張本体は `extension/` 内で完結します。manifest・HTML・service workerの相対パスはこのフォルダーを基準とします。設定や保存データの互換性のため、既存の `cgww` キーを安易に変更しません。

元ページ・列のDOMと未送信入力を保持し、DOM再描画や復元が入力を上書きしないことを検査します。SPAの現在URLとiframeの読み込み時URLを区別し、分岐確定のためにiframeを作り直しません。本体操作は公開画面の対象を照合し、非公開API・資格情報を利用しません。

## CIと公開

mainへのコミット・pushはソースへの反映です。使用中のChromeへの反映には、同じ読み込み先の更新、拡張の再読み込み、ChatGPTページの再読み込みが必要です。版番号変更やGitHub Releaseの公開は別の操作であり、mainへ反映しただけでは公開済みになりません。更新履歴の「main反映済み」はこのソース反映を示します。

GitHub Actionsの自動検査は実サイトの受入れを代替しません。CIの公開成果物は今回のrunIdと一致する整形済み結果に限定します。リリース、インストール、認証済みサイト操作は通常CIで自動実行しません。

## ライセンス

[MIT License](../LICENSE)。旧名を含む保存キーと設定形式は互換性のため維持します。第三者由来の権利に関する問題は出典を確認して扱います。
