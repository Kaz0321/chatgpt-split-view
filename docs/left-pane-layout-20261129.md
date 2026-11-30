# 左ペインの配置・常時表示の修正

2026-11-29。実装・ローカル検証完了。履歴確認後、未完了だった結果記録を追記した。公開・push・実サイトへの適用はこの作業では行っていない。

## 動作

- 分割中は元ページの左の会話履歴を常に表示する。分割前に閉じていた場合や旧非表示設定を読み込んだ場合も表示する。分割中に閉じられたら再表示し、メイン画面では通常の開閉に戻す。
- 分割中のボタンは「履歴を表示」。同じ閉状態で自動の開く操作を繰り返さず、ページ側の一時的なDOM再生成でも試行回数を保持する。既知の開く操作が効かない場合は、このタブに登録された会話だけの限定一覧を明示して提供する。
- 左下の横スクロールバーと不要な余白を修正し、縦スクロールを保持。
- メイン画面と分割画面を切り替えた後も左操作アイコンの順序と位置を保持。
- メイン画面の復帰ボタンは「分割」とし、ChatGPTロゴの直後に配置。
- 左側の本体・拡張アイコンの説明が他の領域の裏へ隠れないよう修正。
- 元ページと分割列の入力、添付、editorとiframe documentの同一性を回帰検査。

## 要件・独立レビュー

REQ-PANESと入力保持要件を中心に検証。LEFT-CONTROLS-001/002、LEFT-SIDEBARの4件、SIDEBAR-ALWAYS-001〜007を必須ケースへ追加。従来554件を維持して常時表示7件を追加し、必須台帳は561件。

配置修正の独立試験は同一assertionで修正前4 FAIL→修正後4 PASS。追加の本体展開・検索確認1 PASS。常時表示は旧候補で閉状態・旧設定・fallbackの失敗を記録し、最終7件PASS、再試行・skipなし。レビュー中にfallbackへのクリック遮断とDOM再生成時の自動操作増加を発見し修正した。旧「分割中に隠す」期待値はユーザーの明示した新仕様に合わせ、独立レビュー済みの期待値へ更新。

独立証拠: `D:/Codex/Projects/Split-View/work/left-pane-layout-20261129/review/` の `review.md`、`always-visible-review.md`、各red/green記録。契約承認は同ディレクトリの `always-visible-contract-approval.json`。画像基準は変更箇所の実画像を確認・独立レビュー後に更新。

## 最終検査

`npm run qa:ci`、終了0。`PLAYWRIGHT_BROWSERS_PATH=D:/Codex/Projects/Split-View/work/playwright-browsers`、`SV_QA_CONTRACT_APPROVAL=D:/Codex/Projects/Split-View/work/left-pane-layout-20261129/review/always-visible-contract-approval.json`。

run `2026-11-29T12-24-18-745Z` はCOMPLETE、automatedReady=true、releaseReady=false。
通常自動検査562 PASS（Node404、Chromium実MV3 loopback154、static3、Windows観測1）。別枠の未統合試作7 PASSを含め集計569 PASS。LIVE13 NOT_RUN。全stage、package一致、mutation・証拠検査PASS。
再開時に現行source/suiteがこの固定結果と一致することを確認した。結果を再生成せず固定証拠を保持。

- 基準commit: `74d35aa7d691d810a4dc79a93d37a1aa9c7481c8`、dirty=true
- sourceHash: `0ec6bdeb6ef716ddf34e6662a0020ce3c289627e3c945639bf5371a81b57b8be`
- testSuiteHash: `19cfc188e224f2fdfaeda2356d4551f1cb1a785e1900164e365223ccee5f21ad`
- packageHash: `2fa207b0750a29b702f26b30c5fb45750ccb9c5f46b01b93b91de9ab70935abc`
- [固定全結果](../artifacts/qa/2026-11-29T12-24-18-745Z/report.json)
- [全ケース結果](../artifacts/qa/2026-11-29T12-24-18-745Z/report.md)
- [実行ログ](../artifacts/left-pane-layout-20261129/qa-ci-always-visible-final.log)

## 未確認・再開条件

この候補の実サイト13件は実装済み、実行0・合格0・未確認13。従前のURL判定によるPOLICY_STOPは未解消。loopback試験を現行ChatGPT本体の検証に代用しない。正式な停止解消と専用アカウント・候補の確認後にLIVE-UNSENTから全13件、通常Chrome比較を進める。日本語IME、ExplorerからのDnD、hot reloadも未確認。配布可とは判定しない。

既存の未コミット変更を保持。ユーザー提供画像は個人情報を含み得るためprivate参照のままとし、本報告には転載しない。D直下の浅い一覧は作業前後とも5項目で増分なし。
