# Split View QA 運用手順

2026-11-29。現在の判定は `artifacts/qa/current.json` と参照先の `report.json`、実サイトは `artifacts/live/current.json` とその参照先を読む。過去の498 PASSや個別の実サイト成功は、現在の候補の合格へ転用しない。実測・変更内容は [今回の報告](qa-hardening-20261129.md) を参照。

## 1. 候補と環境

Windows正本: `D:/Codex/Projects/Split-View/repository`。git remote/branch/HEAD/statusを読み、未コミットの製品修正を保持する。拡張の同じ版番号は同じ内容を意味しない。runのidentityはcommit、dirty、差分hash、extension sourceHash、testSuiteHash、各ファイルhashを含む。suiteにはtests、fixture、scripts、lockfile、設定、workflow、QA契約、プロジェクトskillを含む。

Node 24、Python 3、lockfileどおりの `npm ci`、固定Playwright 1.65.1のChromiumを使用する。必要な導入だけを行い、通常利用中のChromeへ接続しない。

```powershell
Set-Location D:/Codex/Projects/Split-View/repository
$env:PLAYWRIGHT_BROWSERS_PATH='D:/Codex/Projects/Split-View/work/playwright-browsers'
$env:SV_QA_CONTRACT_APPROVAL='D:/Codex/Projects/Split-View/work/left-pane-layout-20261129/review/always-visible-contract-approval.json'
npm run qa:ci
```

承認ファイルは独立レビューが作成した初回契約用。添付Undo・分岐修正に加え、ユーザー指定の分割中の左履歴常時表示に対応する期待値変更を含む最新版を上に示す。旧承認ファイルは証拠として保持するが、現在のalias hashとは異なる。hashが変われば使い回せない。通常の実行では信頼する基準commitと比較する。runは候補を専用ディレクトリへ固定し、実際のworkerから読み出したbytesと照合する。loopback用コピーの変更はorigin置換のみで、置換前後の来歴を残す。各profileとQA全体に排他lockを持つ。既存lockを削除する前にPID・所有run・ブラウザ終了を確認する。

出力と子プロセスTEMPはプロジェクト配下。D直下・個人profile・全体TEMPを変更しない。`current.json` 不在なら `latest.json` の参照先を確認して「今回の実行状態は未確認」と記録する。不在は成功・未稼働の証明ではない。

## 2. 通常CI

`npm run qa:ci` と `npm run qa:run` は必須自動検査が全て成功したときだけ終了0。終了1はFAIL/FLAKY/NOT_RUN等、終了2はセットアップ停止。`--skip-browser` は調査用で、必須未実施になるため成功しない。`npm run qa:gate` はさらに同一候補の13件LIVE合格を要求する。

順序はpreflight → 負例/証拠試験 → 構文/版 → Node → 保存境界 → 別枠試作 → browser inventory/実MV3 → package/一致検査 → trace/PNG/runtime検証 → mutation → memory → identity再照合。旧試作の成功を配布版の保証に含めない。

`artifacts/qa/<runId>/` にidentity、caseごとの時刻/試行/期待結果、browser JSON、各contextのtrace/PNG/events/receipt、memory、凍結candidate ZIP、集計を保存する。通常窓・新規page・再起動contextを独自に記録し、失敗・timeoutでもcleanupで保存する。retry成功でも初回の失敗を保持してFLAKY。receiptのhashに加え、trace ZIPの内容・PNG形式・worker実行ファイルを検査する。

セットアップ停止は今回のBLOCKEDへ更新し、古い公開reportを成功扱いしない。別runのlockで拒否された場合は当該runの `attempt.json` と `report.json` を残し、進行中runのcurrentを上書きしない。構文エラー等でrunner自体が起動できない場合もCIの `artifacts/ci/attempt.json` が今回の試行を示す。CIは今回のcurrentと同じrunIdの公開reportだけを収集する。

## 3. 契約変更とCIの信頼境界

必須case削除、旧LIVE基準変更、skip/only、欠けたstage、証拠不一致、integrity不明を合格にしない。旧IDの名前変更はcase-aliasesで明示し、独立レビューで期待値との対応を確認する。初回のalias/live-contract/artifact-format導入は外部承認が必要。

この初回PRは信頼するbaseに新しい契約がないため、既定CIではCONTRACT_REVIEW_REQUIREDで停止する。候補内で自己承認する回避は設けていない。保守者による契約差分レビュー後、保護された基準へ登録することが必要。任意PRが実行script自体を書き換える攻撃まで、候補側のJavaScriptや承認JSONだけで防げるとは主張しない。リポジトリ側の保護された必須check・workflow変更レビューは管理設定として別途必要。今回、その管理設定の変更やmainへのmergeは行っていない。

## 4. 認証済み実サイトQA

```powershell
npm run qa:live -- --plan
npm run qa:live -- --prepare
npm run qa:live -- --config <private-environment.json> --case LIVE-UNSENT
npm run qa:live -- --config <private-environment.json>
npm run qa:live -- --config <private-environment.json> --chrome-compat --case LIVE-NATIVE
```

planは契約一覧であり動作確認ではない。prepareは専用のbase/candidate/upgrade/chrome-base/chrome-compatと旧版の固定コピーを作るだけで、ブラウザもログインも開始しない。旧版はgit `75e1a50c442d21d292dc46501f8ad2b3148ddef7` の全ファイルと照合する。

現在はWindows操作ツールのURL-confidence安全停止が未解消。環境はPOLICY_STOPのまま、実行はブラウザ起動前に拒否する。別ツール、別profile、設定緩和による迂回は行わない。正式な経路で停止が解消された証拠が得られた後だけ、その参照と日時をenvironmentのaccess.resolutionへ記録する。

その後に必要な初期準備は、専用QAアカウントの初回ログイン/MFA、レビューしたsource/suiteの固定、通常Chrome互換用の公式拡張画面での手動導入。パスワードやコードをチャットへ渡さない。未信頼PRを認証済み環境で実行しない。Chromeへ非対応の強制sideload引数は使わず、Chromium用flagsと区別する。個人profileからcookie等をコピーしない。

同じアカウントは環境横断lock、各profileは専用lockで排他。全終了では自分のPIDが消えたことを確認し、同じprofile/extension IDで2回再起動する。browser終了不明ならlockを保持する。操作対象は生成した合成会話・2プロジェクト・小さなテキスト資材だけ。seedは各送信/改名/作成の前にpendingを記録し、結果不明を自動再送しない。完了済みIDは再作成しない。

通常の13件は最初にLIVE-UNSENTを実行し、最初の不合格で停止する。`--case` は選択範囲の成功で終了0だが、他ケースはNOT_RUN、releaseReadyはfalse。Chrome互換は独立した補足runであり、Chromiumの13件を代用しない。

## 5. LIVEの証拠と配布判定

ChatGPT本体操作は `tests/live/native.mjs`、拡張操作は `split-view.mjs`、環境は `session.mjs`、13ケースは `recipes.mjs`。本体の保存済み履歴・既知のseed・会話URLで判定する。不在の判定前には既知のuserMessagesが表示されるまで待つ。回収文は所有会話URLと対にする。列順は見た目の順序を照合し、更新は非既定設定を保存して比較する。

private runには凍結environment/fixtureとhash、case observations、各mode/context/restartのtrace/PNG/runtime、receiptを保存する。公開用 `public-results.json` はrun/hash/case/status/reasonだけを出す。認証情報・会話本文・URLを含み得るraw traceを公開しない。

送信直後終了は、送信前にtrace/screenshotを確保し、send操作直後は保存待ちを挟まず自分のbrowserを閉じる。送信直後そのものの画像は保証せず、境界時刻と再起動後の本体履歴を証拠にする。サーバへ届いたか不明な場合はOUTCOME_UNKNOWNで止まる。

```powershell
npm run qa:gate -- --live-file <private-run/live.json>
```

source/suite/packageが全て一致し、13件の全観点と証拠が検証できることが必要。ローカルfixtureのoriginやrunnerではLIVEを通せない。手書きのPASS、レビューの承認、別候補の過去成功では通らない。通常Chrome互換・残るOS/MV3項目も配布前に確認する。

## 6. 修正と中断・再開

分類 → 最小再現を追加 → 修正前assertion failure → 修正 → 関連回帰 → 別コンテキストの独立レビュー → 候補固定の全ゲート。PRODUCT_ASSERTION、HARNESS_ERROR、ENVIRONMENT、AUTH_REQUIRED、SITE_CHANGED、POLICY_STOP、OUTCOME_UNKNOWNを区別する。同一原因は3回または15分を目安に根拠のない再実行を止め、試した仮説・証拠・次の判別操作を引き継ぐ。

current、lastRun、seedPending、lock、所有PIDを確認して再開する。INCOMPLETEは観測による結果確定が必要。変更後はhashを更新して再実行し、古いPASSを流用しない。ログイン/認証、安全停止の正式な解消、保持方針の変更、未承認の破壊的操作だけを人へ戻す。独立して進められる作業は続ける。

## 7. 残る限定確認

- 日本語IMEの実変換とExplorerからの実DnDはNOT_RUN。日本語文字列fill・composition fixture・file pickerとは区別する。現状のOS操作安全停止を解消せずに別経路で試さない。
- MV3 worker停止/復帰、通常page reload、同じprofileのcold extension reloadは自動化。command-line sideload下のruntime.reloadは拡張が外れてpopupが開けず、hot reload合格は未確認。最初の診断を保持し同じ失敗を繰り返さない。
- document/node数、閉じた後の残留、反復操作と復帰時間を記録。読込frame数の増殖はassertするが、性能のリリース閾値は複数runのばらつきが揃うまで未設定。観測した単一値を性能保証にしない。[メモリ調査台帳](memory-investigation-backlog.md)の保留項目を保持する。
- 画像比較はJA1280/EN800の固定rail。初回画像は目視レビュー後に登録。通常実行で基準画像を自動更新しない。
