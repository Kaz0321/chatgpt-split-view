# 添付付き列のclose／Undo修正（2026-11-29）

ユーザー依頼「添付付きの列を閉じてUndoすると添付が失われる問題も修正して。同じ再現試験と全体の自動試験で、修正後の動作を確認して」に対応。

## 修正内容

closeでiframeを破棄しUndoで再作成していたため、添付の選択状態やサイト側のページ内状態が消失していた。直近1件の読み込み済み列を既存の30秒Undo期間だけ、元のDOM位置で非表示・操作不可にして保持する。Undoは同じpane object、ID、iframe、documentを再利用する。iframeの付け替えやFileListの人工的な再構築は行わない。

- 同じ会話を左の履歴・閉じた履歴・保存グループから開き直す場合も、保持中の文書を再利用する。
- 次の列を閉じると前件を解放し、保持は最大1件。30秒後はタイマーでiframeとobserver/listener/draft recoveryを解放する。遅延タイマー時もUndo等の入口で期限を確認する。
- 保持中のアップロードや生成はサイト側で継続し得る。ブラウザ終了・再読み込み・保持期限後の添付復元は対象外。閉じた履歴の永続データは引き続きURL・タイトル・幅等のメタデータだけ。
- 再開後の入力・保存・名前変更が、元のpane objectと文書を参照し続けることを検査する。

## 修正前と同じ再現

修正前の固定run `2026-11-29T05-23-28-138Z` は、`PANES-UNDO-ATTACHMENT-001` が選択ファイル1件→0件でFAIL。旧証拠は保持：[修正前報告](alternative-qa-20261129.md)。

同じ試験の添付・退避テキスト・送信不増加の期待値を変えずに再実行し、初回修正後にPASS。[初回結果](../artifacts/attachment-undo-fix/20261129-01/repro-after-01.json)。

追加した5経路（Undo、左履歴、閉じた履歴、既存会話グループ、新規未送信チャットのグループ）では同じiframe/document/editor/File objectとファイルの内容を照合し、復帰後の編集が再読み込み後に手動回収できることを確認する。未送信チャットは同じURLでも別々の列なので、保存グループの元IDで保持列を判定する。`MEM-LOCAL-001` は即時解放から、反復closeで保持最大1件・実30秒後に0件へ変更。タイマーや解放処理を省いて成功する期待値にはしない。Nodeの2つの変更ケースは独立レビュー対象のaliasで旧IDを維持し、旧必須535件は削除していない。新規7件を加え必須542件。

途中のメモリ試験では同名「新しいチャット」ボタンが本体と拡張にあるため選択が曖昧で失敗した。製品の失敗とは区別して初回証拠を保存し、拡張のボタンを明示して再実行しPASS。新規チャットの追加試験はfixture側にfile inputがなかったため初回がセットアップtimeoutになり、同じネイティブfile inputを新規チャットにも設けた後PASS。これらを製品不具合の再現へ混ぜない。

## 最終検証

全体run `2026-11-29T05-53-14-513Z` は完了。`node scripts/qa/run.mjs --automated-gate` は **終了0**。通常自動検査は **543 PASS / 0 FAIL**、未統合試作7件は別枠PASS。機械集計は **550 PASS / 13 NOT_RUN**。13件のNOT_RUNは認証済み実サイト検査であり、通常自動検査の省略ではない。

- ブラウザ **136 PASS / 0 FAIL / 0 SKIP / 0 FLAKY / retry 0**。元の添付消失再現と追加5経路、実30秒の解放、戻るボタン7件、既存UI・再起動の回帰を同一候補で確認。
- Node **395 PASS**、保存境界7件、3種の故障注入検出、配布用ZIPと候補の一致、trace/PNG/runtimeの証拠検査も成功。
- 必須542 IDを全てPASSで確認。`automatedReady=true`、`integrity=true`。実サイト未実施のため `releaseReady=false`。
- ソース・試験群は実行前後で一致。凍結ZIPと現在の配布用ZIPの両方がreportのpackageHashと一致。Windowsメモリ280サンプルを記録。
- 終了後、所有QAブラウザ・profile lock・全体run lockの残り0、D直下の増分0を確認。[終了確認](../artifacts/attachment-undo-fix/20261129-01/postchecks-system.json)。

[固定run全結果](../artifacts/qa/2026-11-29T05-53-14-513Z/report.json)、[全件台帳](../artifacts/qa/2026-11-29T05-53-14-513Z/report.md)、[最終一致検査](../artifacts/attachment-undo-fix/20261129-01/final-identity-audit.json)。

- commit: `c7b9ea1262957d442449769c1b6401ae68f02da1`、dirty候補（既存変更を保持）。
- sourceHash: `18a5d7dae34f24114dd21146a7bbb122d5ddbfd1431e74e7799f84e91ca7ac45`
- testSuiteHash: `cec539bce28ca3079188f7989ae80863fe6283dceea67a3898f0516cc51ce2d0`
- packageHash: `82d8271b23d866bc8e8c244513a561ba0764d4460b8ba8049d0922906d0197c2`

独立レビューは保持処理5件、履歴文言更新後1件、新規未送信チャットのグループ1件が各固定revisionでPASS、retry 0。最終revisionのextension全ファイル一致も確認した。[独立レビュー報告](../../work/attachment-undo-fix-20261129-01/review/review.md)、[契約変更の外部承認](../../work/attachment-undo-fix-20261129-01/review/contract-approval.json)、[新規ケース追加の補足](../../work/attachment-undo-fix-20261129-01/review/contract-review-new-chat.json)。

実サイトの安全停止は未解消であり、ローカル試験結果を13件LIVEや配布合格へ代用しない。タイマーによる解放はブラウザが実行を停止・制限した場合に遅れることがある。保持状態をブラウザ再起動後へ引き継ぐ機能ではない。

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='D:/Codex/Projects/Split-View/work/playwright-browsers'
$env:SV_QA_CONTRACT_APPROVAL='D:/Codex/Projects/Split-View/work/attachment-undo-fix-20261129-01/review/contract-approval.json'
node node_modules/@playwright/test/cli.js test tests/browser/pane-attachment.spec.mjs
node scripts/qa/run.mjs --automated-gate
```

各実行はプロジェクト内の個別出力・TEMPを利用。commit/push/配布、既存のQA Chromeへの適用は行っていない。
