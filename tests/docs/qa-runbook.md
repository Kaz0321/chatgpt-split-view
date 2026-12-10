# QA運用手順

リポジトリルートで実行します。端末固有のセットアップ、承認ファイル、個別作業メモはGit管理外の作業領域へ置いてください。

## 前提

- Node.js 24以上、Python 3、`npm ci` によるlockfileどおりの依存関係。
- `npx playwright install chromium` で現在のPlaywrightに対応するブラウザーを用意する。
- キャッシュの場所を変える場合はプロセス単位の `PLAYWRIGHT_BROWSERS_PATH` を使う。絶対パスをソースへ書き込まない。
- 実行前に `artifacts/qa/current.json` と実行lockの所有者を確認する。稼働中の他の実行を上書き・停止しない。

## 実行

| コマンド | 対象 |
| --- | --- |
| `npm run check` | 構文・manifest・版の整合 |
| `npm test` | Nodeの回帰試験 |
| `npm run test:browser` | ローカルChromiumと実MV3拡張のfixture試験 |
| `npm run qa:ci` | 必須自動検査・証拠整合・配布物を含む自動ゲート |
| `npm run qa:live -- --plan` | 実サイトの受入れ条件一覧。実行証拠ではない |
| `npm run qa:gate -- --live-file <private-live-results.json>` | 同一候補の実サイト証拠を含む配布判定 |

`qa:ci` はpreflight、失敗保持の負例、Node、保存境界、ブラウザー、配布物、証拠、mutationを検査します。必須FAIL・FLAKY・NOT_RUN・証拠不一致は成功扱いしません。`--skip-browser` は調査専用で、必須試験を省略した成功にはなりません。

## 出力と判定

すべての生成結果はGitignore対象の `artifacts/` に置きます。

- `artifacts/qa/current.json`: 今回の実行IDと状態。
- `artifacts/qa/<runId>/`: 固定candidate、identity、raw report、trace、画像、実行ログ。
- `artifacts/qa/public/`: 公開用に整形した結果。コミットしない。CIは今回のrunIdと一致する結果だけを収集する。
- `artifacts/live/`: 専用プロファイルとprivateな実サイト証拠。公開しない。
- `dist/`: 生成した配布ZIP。コミットしない。

`current.json` がない場合は今回の実行状態を未確認とします。古いlatestや異なるソースのPASSを引き継ぎません。sourceHash・testSuiteHash・packageHashと証拠の一致を確認します。自動検査のPASSは実ChatGPTでの成功を意味しません。

一時メモ、修正調査、端末固有の診断・承認ファイルはリポジトリ外のプロジェクト作業領域に置きます。固定runの証拠・ハッシュ・当時のパスを書き換えません。

## 実サイト受入れと安全停止

`npm run qa:live -- --prepare` は専用環境だけを準備します。認証には専用テストアカウントを使い、普段のプロファイルや会話を利用しません。既存のURL確認・操作許可の停止がある環境では、正規の経路で解消された証拠が必要です。別ブラウザーや別ツールで迂回しません。

準備環境は既定で `POLICY_STOP` です。`--config <environment.json>` で起動する前に、停止の解消、専用アカウント、承認済みのsource/suite、インストール済みbytes、プロファイル範囲、排他lockを照合します。パスワード・認証コード・個人情報はソースや公開結果へ書きません。

必須条件は [要件台帳](../qa/requirements.json) と `scripts/qa/live-contract.mjs` が正本です。実サイト13件は全条件を満たす同一候補の証拠が必要です。部分成功や合成DOMの成功で代替しません。

## 契約の変更

必須ケースの削除・旧LIVE基準の変更・alias変更は通常の整理とは区別します。信頼する基準commitを `SV_QA_CONTRACT_BASE` で指定し、独立レビューが必要な変更ではGit管理外の `SV_QA_CONTRACT_APPROVAL` を使います。候補自身が承認を捏造して通過させてはいけません。

旧コミットの `qa/` と現在の `tests/qa/` は契約比較時に対応付けます。テストの機能名への改名でも既存のcaseIdを維持し、検査の削除に見せかけて必須件数を減らしません。

## OSプロセスメモリの記録

Linux の自動ゲートは、QA プロセスと追跡できた子孫の `smaps_rollup` を 2 秒間隔で記録します。RSS は共有ページを PID 間で重複計上し得ます。PSS は共有ページを按分し、USS は private clean と private dirty の常駐ページの合計です。Windows の private bytes はコミット量です。JS ヒープは別の証跡に記録します。

`memory-processes.jsonl` は PID とプロセス開始時刻、サンプル時刻、カウンター、消滅や読取失敗による欠測を保持します。`memory-summary.json` の最大値には取得できた全対象を読めたサンプルだけを使います。常時追跡や短時間ピークの保証はなく、計測ゲートに使用量・削減率の閾値はありません。

## Cloud LIVE の事前確認

URL 安全停止は発生時のターン・対象・経路と、現在の Cloud の許可を別々に記録します。別 runtime のログアウト済み公開画面の表示だけでは認証済み LIVE は開始できません。正式な現行許可とレビューの根拠を保存し、`--prepare` が作る初期停止を解除する前に専用 QA アカウントと候補ハッシュを照合します。

LIVE 設定の `qaAccountHash` は専用 QA アカウントのメールアドレスから前後空白を除き小文字化した値の SHA-256 です。生のメールアドレス、設定、プロファイル、trace は Git に置きません。ログインは隔離プロファイルで本人が引き継ぎ、テストは同じプロファイルとアカウントの照合が通った後に開始します。失敗時や結果不明時は旧プロファイルと作用記録を保持し、再送せずに既存の結果を確認します。

### LIVE の許可範囲と未確定操作

解除記録の `access.resolution.scope` に `environmentId`、`accountHash`、`origin`、`profileIds`、`caseIds` を保存する。シードが必要なときは `SEED` も記録する。これは公式経路で確認した操作範囲の記録であり、拒否された操作を許可するための設定ではない。

同一アカウントの全作業コピーは同じ Cloud 実行機で運用する。アカウント共通ロックと pending 記録はその実行機内で共有される。異なる実行機をまたぐときは、既存 run が停止し未確定作用が観測で解決されたことを確認する。pending は全選択ケースが合格し、所有ブラウザーが終了した後にだけ自動消去する。停止後は別 config で再開する前に、対象の外部作用と確定した結果の証跡を非公開で保全し、共通ロックのもとで pending を退避する。

LIVE の trace ZIP は対象ページに結び付いた実際の操作メタデータだけを保存する。保存 ZIP からネットワーク、リソース、入力パラメータを除外します。絞り込みに使用する Playwright の生データは非公開領域に一時生成されます。異常終了時に残った生データも公開しないでください。PNG・観測・receipt・trace の検査は継続します。
