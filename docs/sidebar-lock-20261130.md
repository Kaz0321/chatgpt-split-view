# 左ペインの自動展開・閉じる操作の無効化

2026-11-30。ユーザーの実画面報告「分割しても自動で開かない、分割後に閉じられる」に対応した追加修正。ローカル実装と検査は完了。同じテスト用Chromeへ再反映し、対象の左ペイン動作は実画面でも確認済み。13項目の全体受入れは未完了。

## 修正

- 日本語の「サイドバーを表示する」等の既知の開くラベルを認識する。
- 拡張が固定した外枠の幅だけで展開済みと判断しない。開くボタンが見えていれば未展開として本体の開く操作を行う。
- 分割中は本体の閉じるボタンをdisabled/aria-disabledにし、pointer、click、Enter/Spaceのkeydown/keyupも本体handlerへ渡さない。
- メイン画面へ戻すと元のdisabled/aria-disabledを復元する。同じボタンのラベル変更とDOM差替えにも追従する。元からdisabledの状態も保持する。
- 自動開操作の回数制限、未送信文・添付・同一editor/File保持は維持する。

## 再現とレビュー

独立した旧候補で5項目assertion FAIL。日本語ラベル、markerless時の固定幅誤判定、閉操作のhandler実行を再現。修正途中のSpace keyupによる抜けも独立検査で発見し修正。
SIDEBAR-LOCK-001〜005を追加し、SIDEBAR-ALWAYS-003は閉操作後の再表示だけでなく本体のclose handlerが0回であることへ強化。既存561件を維持し必須台帳566件。v05のmockは展開後に開くボタンが消える実態を表現するよう修正し、期待値・タイトルは保持。
独立focused6件PASS。途中の005はfixtureの長い仮ラベルが履歴へ重なったため、同寸アイコンへ直して同一製品sourceで再実行。最終全体検査では修正済みの全specが1回でPASS。
独立レビュー: `D:/Codex/Projects/Split-View/work/sidebar-lock-20261130/review/review.md` と `review-verification.json`、red-source / refined-fixture-red / green-final / green-replacement。実際のChatGPT全DOMの再現ではなく、サイト側の操作契約を持つloopback実MV3検証。

## 最終検査

`npm run qa:ci` 終了0、run `2026-11-29T16-40-29-885Z` COMPLETE、automatedReady=true、releaseReady=false。
通常自動検査567 PASS（Node404、実MV3 Chromium159、static3、Windows観測1）。別枠の未統合試作7件を含め574 PASS。実サイト13 NOT_RUN。全stage、package一致、mutation・証拠整合PASS。現行source/suite/ZIP一致を再確認。

- 基準commit: `74d35aa7d691d810a4dc79a93d37a1aa9c7481c8`、dirty=true
- sourceHash: `1705313591e0d53c60b0cac430467b09c4860c36fe394056dad3ce1fce6e7272`
- testSuiteHash: `a89cf39cf70016745434c0bea4872ffc885fea461768e1189d446933e5351831`
- packageHash: `d646215f8133b6f35a708d066ac660f0da1224fdd603c42486d58e187ccb258f`
- [全結果](../artifacts/qa/2026-11-29T16-40-29-885Z/report.json)
- [全ケース](../artifacts/qa/2026-11-29T16-40-29-885Z/report.md)
- [実行ログ](../artifacts/sidebar-lock-final-20261130.log)

再実行環境: PLAYWRIGHT_BROWSERS_PATH=`D:/Codex/Projects/Split-View/work/playwright-browsers`。aliases変更なしのため独立承認 `D:/Codex/Projects/Split-View/work/left-pane-layout-20261129/review/always-visible-contract-approval.json` は有効。

## 実サイト・配置

この候補のLIVE13件は実装済み、実行0/合格0/未確認13。以前のURL判定停止は正式解消未確認。通常Chrome比較、IME、Explorer DnD、hot reloadも未確認。実サイト合格や配布可能とは扱わない。
配置前はupgradeテストChromeに前回候補が読み込まれていた。以下の配置追記・実画面確認で同一profileへの更新を完了した。profileを初期化せず、安全停止を別経路で迂回しない。
製品リリースは未承認。後続のユーザー指示で既存QAブランチへ修正をコミット・プッシュする。

## 配置追記

テスト用Chromeを通常終了し全Chromeプロセス終了を確認。同じupgrade読込先へ最終候補を配置した。16ファイルのhash一致・manifest権限不変。旧拡張を上記作業領域のdeploymentディレクトリへ保存。profileは保持。再起動と実画面確認はこの追記時点でPENDING。

## 実画面の限定確認（2026-11-30）

既存upgrade-Appショートカットから同じ専用Chromeを再起動。元画面の閉じるボタンが有効に戻ることを確認して閉じ、「サイドバーを表示する」の状態を観測。そのまま「分割表示に戻る」をクリックすると、履歴が自動で再表示され、本体の「サイドバーを非表示にする」がdisabledになった。実画像でも履歴を確認し、閉じる位置への座標クリック後も履歴が表示されたままを確認した。元画面と表示中の分割列の既存未送信文は観測上保持。新規投稿・会話削除はしていない。最後は分割表示のまま残した。

今回の対象動作はPASS。全13件の実サイト受入れを実行したわけではなく、機械台帳の13 NOT_RUNとreleaseReady=falseは維持。過去のURL判定停止の恒久解決を意味しない。実サイトの会話URL・本文・画像は本報告へ保存していない。配置receiptに候補hashと限定観測の真偽を記録した。

## 後続の残件試験と公開範囲

2026-11-30の残件再開では、専用列の追加操作中にURL-confidenceの安全停止が再発した。列追加の成立は未確認、試験文の入力・送信は未実施。追加のLIVE合格は付けていない。次回は列数を観測してから再開する。

このコミット対象は製品修正、テスト、検査記録と説明文書。既存のローカル運用メモ `.agents/skills/split-view-qa/SKILL.md` の変更は作業ツリーに保持し、含めない。固定runのtestSuiteHashにはその運用メモの当時のbytesも含まれるため、コミットだけをcheckoutしたsuite hashとは区別する。製品とテストの内容は検査済み候補と一致する。個人profile、実サイトのraw画像・会話内容、private作業資材は送信対象外。
