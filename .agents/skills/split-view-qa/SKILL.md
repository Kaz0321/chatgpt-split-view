---
name: split-view-qa
description: Run and improve QA for Kaz0321/chatgpt-split-view, reproduce regressions, verify candidate evidence, and distinguish offline CI from authenticated ChatGPT and release acceptance. Use for this extension's testing and repair, not general browser tasks.
---

# Split View QA

作業対象は `Kaz0321/chatgpt-split-view`。作業対象は現在のリポジトリルートから解決する。まずgit remote、branch、HEAD、dirty差分を確認し、古いQAブランチ・配布物で現在の変更を上書きしない。同じ版番号だけで候補を同一視しない。

入力は候補の場所、変更差分、対象のREQ/LIVE caseId。指定が不足しても、現在の差分と `tests/qa/requirements.json`、`tests/qa/required-cases.json`、`artifacts/live/current.json`、`tests/docs/qa-runbook.md` を読み、独立して進められる部分を実行する。

## 経路の選択

- 通常CI: `npm run qa:ci`。Node、実MV3のloopback fixture、障害注入、mutation、証拠整合、packageまで実行。現行固定Chromiumを使用する。ChatGPT認証を前提にしない。
- 認証済み実サイト: `npm run qa:live -- --plan` で契約を確認。ただしplan出力は操作実装の動作確認・実行証拠ではない。初期環境は `--prepare` で作る。この操作はブラウザを開かない。`--config <environment.json>` はscope、承認済みsource/suite、アカウント共通lock、profile、既存停止の解消を確認してから専用ブラウザを開く。旧停止を別ブラウザや別ツールで回避しない。
- 配布候補: 自動検査後、同一package/source/suiteの実サイト証拠を `npm run qa:gate -- --live-file <private live.json>` へ渡す。通常Chrome互換、hot reload、OS固有入力の未確認も台帳で確認する。fixtureや未統合試作のPASSをLIVEへ代用しない。

## 実行前

依存版・Playwrightキャッシュ・出力先を確認する。プロセス限定のTEMPとプロジェクト配下の出力だけを使う。プロジェクト外への展開や既存の固定証拠の書換えをしない。通常プロファイル、既存の個人会話・下書き・添付は対象外。

`artifacts/qa/current.json` のrunId/statusを読む。存在しない場合は `artifacts/qa/latest.json` と参照先を確認し、「今回の実行状態は未確認」とする。current不在を成功や未稼働の証明にしない。実サイトは `artifacts/live/current.json` とそのraw reportを別に確認し、過去の `artifacts/live/current.json` の部分結果と区別する。RUNNING/古いlatestを今回の成功とみなさない。実行lockがあれば所有者と稼働状態を観測し、推測だけで削除しない。読み込まれたworkerのファイルhashと候補hashが一致しない場合は製品試験を止める。

受入契約を変更する場合、候補自身の承認で通過させない。初回導入では独立レビューが作った外部 `SV_QA_CONTRACT_APPROVAL` が必要。保護された基準commitに契約が入った後はその基準と比較する。任意PRのスクリプトや成果物を認証済み環境で実行しない。

## 修正の進め方

1. 最初の失敗のtrace/PNG/events/receiptとidentityを保全し、PRODUCT_ASSERTION、HARNESS_ERROR、ENVIRONMENT、AUTH_REQUIRED、SITE_CHANGED、POLICY_STOP、OUTCOME_UNKNOWNを区別する。
2. 対象要件の独立した期待値で最小再現を追加し、修正前のassertion failureを保存する。起動失敗やtimeoutを製品不具合の再現に数えない。
3. 修正し、関連する回帰を実行する。保存完了・保存中・失敗・送信成否不明を区別し、永続化していない内容の保証を広げない。
4. 別コンテキストのレビュー担当に要件、raw失敗証拠、製品差分、試験差分を渡す。作者の説明だけで承認しない。期待値が同じ誤りを共有していないか、偽PASSの負例で確認する。
5. source/suiteを固定して全機械ゲートを実行。再試行成功はFLAKY。skip、only、必須ケース削除、例外の握潰し、期待値の緩和、無条件の画像基準更新で通さない。新しい画像基準は実画像を確認しレビューする。

同一原因は最大3回の仮説検証、または15分を目安とする。根拠のない再実行を増やさず、原因・試した仮説・最小再現・次の判別実験を残し、別原因や独立作業を続ける。送信・改名・分岐など結果不明な外部操作は一度で止め、観測で状態を確定してから再開する。

## 中断と人への引継ぎ

中断時は候補hash、runId、完了ケース、未確認ケース、環境lock/所有ブラウザ、最後に観測できた操作を保存する。再開時は同一候補か検証し、変更があれば古いPASSを引き継がない。seedPendingやINCOMPLETEがあれば結果を確認し、合成会話やプロジェクトを重複作成しない。

人の操作が必要なのは初回ログイン/MFA/CAPTCHA、許可外アクセス、保持方針の変更、追加の破壊的操作、未自動化のOS操作、予算内に解決しない重大な停止。対象・理由・既試行・最小の一手をまとめる。これらに依存しない実装と検査を先に終える。

## 報告

候補commit/dirty/sourceHash/testSuiteHash/packageHash、変更目的、要件とcase対応、実行コマンド/実測結果/証拠パス、修正前redと修正後green、独立レビュー対応、13件LIVEの実装/実行/合格/未確認、残件と再開操作を示す。公開結果と認証済みprivate traceを分ける。

自動化基盤と製品リリース可否は別判定。必須FAIL/BLOCKED/NOT_RUN/重要FLAKY/証拠不一致が残ればリリース不可。レビュー承認は実行結果の代わりにならない。公開・push・mergeは既存のユーザー承認と受入条件を守る。


## Codexの中断・脱線防止

- 作業開始時に、今回の依頼・完了条件・次の一手を短く固定する。ブラウザ終了・安全停止・会話の圧縮や再開の直後は、それらと最後に確認できた操作を読み直してから続ける。保存先などの常設ルールは守るが、その確認だけを成果として返さない。
- ブラウザ操作の終了通知はタスク完了ではない。操作結果不明なら再送せず、観測可能な範囲で状態を確認する。URL安全停止の場合は保護を保持し、別経路で同じ操作を繰り返さない。独立したローカル検査は継続する。
- 終了前に最新の依頼と報告を照合し、今回の結果・根拠・残件を明記する。根拠が揃わない場合は完了扱いにせず、BLOCKEDまたはNOT_RUNと、再開時の最小の一手を残す。再発時は候補と未実施ケースを固定し、古い会話全体を引き継がず、同じVMの新規Codex会話で最小の読み取り検査を比較する。
