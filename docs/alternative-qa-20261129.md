# 代替経路による不具合確認（2026-11-29）

後続依頼で、下記の添付消失を修正した。[添付Undo修正報告](attachment-undo-fix-20261129.md)を参照。この文書の失敗結果・固定run・hashは修正前の証拠として保持する。

ユーザー依頼「代替手段でバグがないか確認して」に対応。URL-confidence安全停止は未解消のため、実サイトや既存Chromeは操作せず、通信先をloopbackに限定した専用Chromiumで実MV3拡張を検査した。通常プロファイル・実会話・認証情報を使用していない。

## 確認結果

| 項目 | 再現と対応 | 現在の判定 |
| --- | --- | --- |
| 分割表示への復帰ボタン消失 | 元画面の遷移で旧headerがDOM内に残ったまま非表示になる2形状で再現。独立レビューではbody差替えでも再現。可視の配置先を選び直し、body差替え・属性変更・一時非表示からの復帰に対応。native modal中は移動させず、close時のopen/aria-modal属性変更を監視して復帰する。 | ローカル修正確認済み。実サイトの症状との原因一致・実サイト修正確認は未実施。 |
| 閉じる→Undoで添付が消失 | 合成テキストファイルを1件選択後、列を閉じて即Undoすると選択ファイルが0件になる。テキストは退避欄から回収でき、サイト側の送信件数は増えない。 | **未解決。** 現行のテキストだけを復元する設計ではLIVE-PANESの添付保持要件を満たさない。 |

添付消失は既存の設計制限としてUIに記載されていたが、受入要件は緩めない。今回 `PANES-UNDO-ATTACHMENT-001` を通常QAの必須試験へ追加し、失敗をそのまま報告する。FileListだけを人工的に復元して実サイトのアップロード状態も保護できたと見なす修正は行っていない。

## 再現と検証

- 修正前source: `0b6d13400618348f988aeda6641affe63ecf354ec5800f8065790ed36e2da5c4`。既存の全体成功runは `2026-11-29T04-38-40-257Z` だが、この新しい受入試験を含まない。
- `return-before.json`: header交換は1 PASS。非表示header/非表示祖先は2 FAIL。ブラウザ起動失敗ではなく、戻るボタン可視性のassertion failure。trace/PNG/receipt/runtime identityを保存。
- 独立レビューの修正前probe: body差替え、添付close/Undoの2 FAIL。旧証拠は上書きしていない。
- 修正後はnative header交換、非表示header、非表示祖先、body差替え、一時body非表示、native modal境界、HTML dialogのcloseだけによる復帰を検査。通常クリックで分割へ戻り、同じiframe内の下書きとDOM識別子を保持し、列増殖・自動送信がないことを確認する。
- 独立レビューは同じ4ケースを修正前・修正後で比較し、最終4 PASS / retry 0 / exit 0。native HTML dialogを閉じてもボタンが戻らない欠落を独立レビューで発見し、open/aria-modal属性の監視を追加して修正。関連Node検査174件成功。既存の下書き・旧グループ反復復元・完全再起動・sidebar検査も対象とする。
- 途中の追加検査で、一時body非表示からの復帰後にfallback位置へ残る問題を発見して修正。modal fixture自身の重なりによるクリック失敗はHARNESS_ERRORとして保持し、fixtureの表示位置を直した。製品不具合の証拠へ混ぜない。

証拠: [作者側の結果ディレクトリ](../artifacts/alternative-qa/20261129-01/)、[独立レビューの修正前probe](../../work/alternative-qa-20261129-01/review/independent-20261129-141347/)。[独立レビューの修正後probe](../../work/alternative-qa-20261129-01/review/independent-verified-20261129-142253/)も保存。新しい実行では新しい出力ディレクトリを使い、最初の失敗を保持した。

## 実行コマンド

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='D:/Codex/Projects/Split-View/work/playwright-browsers'
$env:SV_QA_CONTRACT_APPROVAL='D:/Codex/Projects/Split-View/work/qa-hardening-20261129/review/contract-approval.json'
node node_modules/@playwright/test/cli.js test tests/browser/return-navigation.spec.mjs
node node_modules/@playwright/test/cli.js test tests/browser/pane-attachment.spec.mjs
node scripts/qa/run.mjs --automated-gate
```

各runはプロジェクト配下のTEMP・結果出力と使い捨てprofileを使用。添付保持試験は修正完了までFAILが正しい結果であり、skip・expected failure・例外の握り潰しで成功へ変えない。

## 最終候補と全体結果

全体run `2026-11-29T05-23-28-138Z` は完了。`node scripts/qa/run.mjs --automated-gate` は終了 **1**。通常自動検査 **535 PASS / 1 FAIL**、未統合試作7件は別枠PASS。機械集計は **542 PASS / 1 FAIL / 13 NOT_RUN**。

唯一の失敗は `PANES-UNDO-ATTACHMENT-001`。ブラウザは131件中130 PASS / 1 FAIL / 0 SKIP / 0 FLAKY。戻るボタンの7ケースは全てPASS。Node393件、保存境界7件、mutation3箇所の検出、配布候補との一致・証拠整合の検査も成功した。

`automatedReady=false`、`releaseReady=false`。13件LIVEは未実施で、今回の結果を代用しない。添付消失が解決するまで通常QAを成功扱いしない。

- [固定run全結果](../artifacts/qa/2026-11-29T05-23-28-138Z/report.json)
- [固定run全件台帳](../artifacts/qa/2026-11-29T05-23-28-138Z/report.md)
- [失敗証拠の整合監査](../artifacts/alternative-qa/20261129-01/failed-evidence-audit.json)：修正前2件と最終添付FAILのtrace/PNG/runtime hashを別途確認。証拠の整合成功は製品試験の成功を意味しない。
- 最終source/suite/ZIPはrunのidentityと一致し、`integrity=true`。Windows memory 242 samplesを保存。
- 所有するローカルQAブラウザの残り0。D直下の増分0。

- sourceHash: `4dbdec470d972b6ef93dc1e1e57772757872cee5a2b7db0fc3c60994c758d084`
- testSuiteHash: `444a33df3c0a7985ed2f6cceed89add6f8ab372d3fca8d03a1b2b4348c381ced`
- packageHash: `af184226fce3379f4326fa173a96311d32e9f6d97029bb7ab22a1f04a904cb52`
- 製品の今回差分は `extension/workspace.js` のみ。既存の他の未コミット変更は保持。

新候補の実サイト合格を主張しない。修正の配布、既存QA Chromeへの適用、commit/pushは行っていない。
