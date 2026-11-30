# 分岐・左操作メニュー・タブ追加警告の修正

2026-11-29。ローカル変更を実装・検証済み。公開・pushはこの修正では行っていない。

## 変更

- 認識した本体の分岐操作を元列で実行させず、特定できたメッセージは新しい隣の準備列へ転送する。
- 既存の準備列がある場合はその列を表示し、入力・添付を守るため自動分岐を行わない。メッセージ特定不能時は新しい準備列を表示する。どちらも準備列で本体の分岐を行う案内を出す。警告取消時は元列でも分岐しない。
- 左操作メニューに各ボタンの説明を追加し、ツールチップを明確化。
- タブ追加警告は設定画面でOFF、または1〜200個を指定可能。初期値9個。表示中の列（折りたたみを含む）の追加時に適用する。OFF時は数値欄を無効化し、空欄でもOFFを保存できる。保存済み閾値は保持する。
- 「分岐準備」は16pxの分岐アイコンに変更。文字DOM、読み上げ名、説明、クリック処理を保持。

## 独立再現と要件対応

REQ-IDENTITY / REQ-DRAFT / REQ-PANES: 独立した修正前候補で、既存準備列、対象不明メニュー、警告取消の3経路が実assertion FAIL。元列のURL変更・入力/添付喪失を再現。
修正後はBRANCH-SPLIT-005〜008の4ケースPASS。準備列での意図的な本体分岐後の子ID・選択メッセージの系譜、元editor/Fileの同一性、既存準備列の入力添付保持を検証。既存必須542件を維持し、新6件を追加。
PANE-WARNING-001とNode追加ケースは任意閾値、取消、OFF、空欄からOFF保存、再読込、設定の即時反映を検証。

独立証拠と承認: `D:/Codex/Projects/Split-View/work/branch-settings-20261129/review/` の `review.md`、`red-20261129-201627/`、`green-20261129-202119/`、`contract-approval.json`。
アイコン追加後の独立レビューはCSS1行のみの差分と処理保持を確認し指摘なし。

## 最終検査

コマンド: `npm run qa:ci`。`PLAYWRIGHT_BROWSERS_PATH=D:/Codex/Projects/Split-View/work/playwright-browsers`、`SV_QA_CONTRACT_APPROVAL=D:/Codex/Projects/Split-View/work/branch-settings-20261129/review/contract-approval.json`。
run `2026-11-29T11-37-08-688Z`、終了0、automatedReady=true、releaseReady=false。
通常の自動検査549 PASS（Node404、実MV3 loopback141、static3、Windows観測1）。別枠の未統合試作7 PASSを合わせて集計556 PASS。LIVE13 NOT_RUN。
全stage、証拠整合、package一致、mutation検査もPASS。最終ブラウザ検査でPANE-WARNING-001、BRANCH-SPLIT-001〜008がPASS。

- 基準commit: `74d35aa7d691d810a4dc79a93d37a1aa9c7481c8`、dirty=true
- sourceHash: `42e97d4ac3126c924210fe8305e6b9afa8b6b9752203fbd9917c870df6982986`
- testSuiteHash: `4e0a2c9274030a0bf875f20eb4013fd2af57640d0b13d5f68add36c3b62e9445`
- packageHash: `932a07f76ea28e8697da92c152b0557961568b13845fc3115660395c1628f9d4`
- 凍結時diffHash: `1ec26e153a2b7f2732ce2cdc8c8d58b849bd4cd564e99dbdfcb3bf818101d173`
- raw結果: `artifacts/qa/2026-11-29T11-37-08-688Z/report.json`
- 実行ログ: `artifacts/branch-settings-20261129/qa-ci-icon-final.log`
- アイコンの目視確認画像: `artifacts/branch-settings-20261129/icon-browser/pane-warning-PANE-WARNING--9f9e6-and-retain-the-custom-value/operation-help.png`

## 未確認と再開

実サイト13件は実装済みだが、この候補で実行0/合格0/未確認13。既存LIVE run `2026-11-29T04-38-38-838Z` はPOLICY_STOPで停止した別候補の記録。ローカルPASSを実サイトの合格に転用しない。正式な停止解消、専用アカウントと候補承認後にLIVE-UNSENT→全13件→通常Chrome比較を行う。IME、ExplorerからのDnD、hot reloadは引き続き未確認。配布可とは判定しない。
既存の未コミット `.agents/skills/split-view-qa/SKILL.md` は保持した。
