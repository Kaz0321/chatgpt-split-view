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

## メモリの切り分け

[メモリ診断](usage.md#メモリ診断)の詳細は、DevTools の Console で対象ページの実行コンテキストをこの拡張に切り替えて確認できます。

```js
CGWWDebug.memorySnapshot()
await CGWWDebug.memoryDetails()
CGWWDebug.inspectElement($0, {maxNodes: 10000})
```

メイン画面の集計から拡張のホストを、操作部分から診断ダイアログを除外しています。iframe の中身は別に集計します。1範囲の既定は10万ノード、診断全体は50万ノードです。対象の要素を選んで調べる場合は上限を100万まで指定できます。DOM の参照を Console で保持し続けると診断値に影響します。

`performance.memory` は環境依存の概算です。詳細は `crossOriginIsolated` かつ `performance.measureUserAgentSpecificMemory` を利用できるページでのみ取得します。分離設定は変更しません。`ua.byPane` は `panes[].key` に対応します。タブの番号や URL で割り振らず、各 iframe の識別子と計測前後の文書の同一性を確認します。帰属不明分、複数対象、ワーカー等は `unattributedBytes` に残します。非対応なら `unsupported`、失敗時は `failed` として通常の集計を返します。

### OS のプロセスを時系列で確認する

Node.js 24 以上で、別添の [process-memory.mjs](../scripts/process-memory.mjs) をローカルで実行できます。Chrome のタスク マネージャーで確認したブラウザー本体、ChatGPT のレンダラー、GPU のプロセス ID を指定してください。以下は5秒間隔で12回計測する例です。

```sh
node scripts/process-memory.mjs --browser 1234 --renderer 5678 --gpu 9012 --interval 5 --count 12
```

対象は1つから指定できます。複数のレンダラーは `--renderer` を繰り返します。役割は指定したラベルで、プロセスの自動識別は行いません。標準出力はCSV形式です。必要に応じてリポジトリ外の非公開ファイルに保存してください。計測時刻はUTCです。PIDの変更、取得失敗時には再度 ID を確認します。

- `rssMiB` は常駐メモリ、`rssDeltaMiB` は初回からの増減です。Windows ではワーキングセットを使用します。
- Linux の `pssMiB` は共有ページを按分した値です。読み取り権限がなければ空欄です。Windows の `privateCommitMiB` はプライベートコミット量で、RAM の常駐量とは異なります。
- 同一 PID 内のタブ別の常駐量は取得できません。異なる PID 間でも RSS に共有ページが重複し得ます。タブを増やす前後でどの PID が増えたかを見て、同時刻の診断JSONと照合します。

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

## 系列とバージョンの確認

| Git ブランチ | Chrome 上の版名 | バージョン | ZIP の識別名 |
| --- | --- | --- | --- |
| `main` | 通常版 | `1.0.x` | `main` |
| `feat/pane-memory-diagnostics` | メモリ診断版 | `1.1.x` | `memory-diagnostics` |

通常版とメモリ診断版は別々に採番します。Chrome の拡張一覧とポップアップで、インストール中の版名を確認できます。ポップアップは manifest の `version_name` を使用します。

1. リリースごとに対象系列の末尾の番号を上げます。`extension/manifest.json` の `version` と `version_name`、`package.json`、`package-lock.json` の先頭とルートパッケージ、README、使い方、更新履歴の先頭を更新します。
2. `npm run verify` と `python3 scripts/package.py` で整合性を検査します。系列名入りの ZIP を配布候補として使います。QA ツール用に同一内容の従来名の ZIP も生成します。
3. タグ作成前に全履歴とタグを取得し、コミット済みの対象ブランチで `python3 scripts/check-version.py --tag vX.Y.Z` を実行します。`vX.Y.Z` を予定のタグに置き換えます。成功した場合のみ同じコミットにそのタグを付けます。このコマンドはタグを作成しません。

`scripts/check-version.py` の `SERIES` に版名と系列の対応があります。Git 履歴がないソースではファイル間の検査だけが可能です。タグの検査には完全な Git チェックアウトが必要です。既存タグは移動せず、公開後の修正には新しい番号を使います。

## CIと公開

mainへのコミット・pushはソースへの反映です。使用中のChromeへの反映には、同じ読み込み先の更新、拡張の再読み込み、ChatGPTページの再読み込みが必要です。版番号変更やGitHub Releaseの公開は別の操作であり、mainへ反映しただけでは公開済みになりません。更新履歴の「main反映済み」はこのソース反映を示します。

GitHub Actionsの自動検査は実サイトの受入れを代替しません。CIの公開成果物は今回のrunIdと一致する整形済み結果に限定します。リリース、インストール、認証済みサイト操作は通常CIで自動実行しません。

## ライセンス

[MIT License](../LICENSE)。旧名を含む保存キーと設定形式は互換性のため維持します。第三者由来の権利に関する問題は出典を確認して扱います。
