# 2026-11-29 QA改善報告

自動化基盤の実装・ローカル検証を進めた。実サイト13件の操作コードは用意したが、認証済みサイトでの動作検証は未実施。既存の安全停止を迂回していない。製品のリリース判定は保留で、commit/push/公開は行っていない。

## 1. 作業対象と識別

- 正本: `D:/Codex/Projects/Split-View/repository`、remote `https://github.com/Kaz0321/chatgpt-split-view.git`。
- branch: `qa/staged-regression-20261128`、HEAD: `c7b9ea1262957d442449769c1b6401ae68f02da1`。既存の未コミット製品修正を保持。
- 製品sourceHash: `0b6d13400618348f988aeda6641affe63ecf354ec5800f8065790ed36e2da5c4`。このQA改善では製品extensionファイルを変更していない。
- `work/windows-qa-20261119-01/extensions/upgrade` の配置全ファイルは現在の製品sourceと一致。今回ブラウザを再操作して実稼働画面の候補を確認したわけではない。ローカル試験は専用コピーのworker実行bytesを候補と照合する。
- 古い固定run `2026-11-28T12-18-26-503Z` の498 PASS / 13 NOT_RUN、source `6d6f22688921f006c7e5274c7f21cd4903931c3767cba7a22868d9f98f0535f1` は履歴。現候補へ流用しない。
- 最新run、suite/package hash、実測集計は以下の最終検査欄と [機械台帳](../qa/latest-report.json) を照合する。dirty差分hashと全ファイルhashは各runのidentity.json。

## 2. 変更ファイルと目的

| 対象 | 主な変更 |
| --- | --- |
| `scripts/qa/contracts.mjs`, `preflight.mjs`, `contract-guard.mjs` | 候補/試験hash、排他、原因分類、全試行FLAKY判定、必須stage/case、基準契約・alias変更レビュー |
| `scripts/qa/run.mjs`, `.github/workflows/staged-qa.yml` | 候補固定、一括検査、正しい終了コード、current/attempt、古いレポートの誤用防止 |
| `tests/browser/harness.mjs`, `evidence.mjs`, `evidence.spec.mjs` | 独自context全てのtrace、PNG、events、worker証拠、timeout cleanup |
| `scripts/qa/evidence-check.mjs`, `artifact-format.mjs` | receipt/hash、trace内部形式、PNG形式、候補とworker bytesの検証 |
| `scripts/qa/negative-checks.mjs`, `mutation.mjs` | 初回失敗/再試行/timeoutの実証、旧集計のred、所有/重複/保存失敗mutation |
| `tests/qa-contracts.test.cjs`, `live-contract.test.cjs`, `live-runner.test.cjs` | ゲート・証拠の偽PASS拒否、実サイト判定器の所有/履歴/cleanup負例 |
| `tests/sequence-faults.test.cjs`, `permission-boundary.test.cjs` | seed付き操作列、保存遅延/失敗/順序逆転、権限・入力境界 |
| `tests/browser/lifecycle.spec.mjs`, `visual-input.spec.mjs` | MV3停止復帰、cold reload、反復資源計測、JA/EN・狭幅・通常操作・固定rail画像 |
| `scripts/qa/live*.mjs`, `tests/live/*.mjs` | 専用環境、信頼/安全停止/認証preflight、合成fixture生成、13操作recipe、本体/拡張操作の分離 |
| `qa/required-cases.json`, `case-aliases.json` | 既存case保持、旧名称との承認済み対応、527件の必須自動検査一覧 |
| `.agents/skills/split-view-qa/`, installed skill | 入力/経路/修正/独立レビュー/予算/再開/報告の再利用手順 |
| `README.md`, `docs/qa-runbook.md`, `staged-testing.md`, `test-density-audit.md` | 現行経路と履歴の区別、環境/証拠/残件の明文化 |

上表は今回のQA変更。git statusにあるextensionや従来回帰等の差分には以前の製品修正が含まれる。過去の固定receiptは書き換えていない。公開qa snapshotは今回のrunから再生成する。

## 3. 試験と要件

| 不変条件/観点 | 対応する検査 |
| --- | --- |
| 明示送信なしに投稿しない、未送信回収、別所有者混同なし | 既存draft/restart/browser保存境界、sequence-faults、LIVE-UNSENT判定器のauto-post/wrong-owner/delayed-history負例 |
| 反復復元で列/候補が増殖しない | 既存group/dedup、seed付き反復、重複mutation、LIVE反復復元契約 |
| 保存完了/保存中/失敗/成否不明を分離 | 7件の既知保存境界、非同期失敗・逆順イベント、failed-save mutation |
| ChatGPT本体の操作を維持 | BASE/OFF/ON共通native fixture、Chat actions、新タイトル入力、sidebar flex/非同期一覧、JA/ENの通常クリック/Tab/Escape |
| 更新・休止・復帰 | 本物のMV3 worker終了/再生成、page reload、同一profile cold reload、LIVE更新recipeは未実行 |
| 証拠と判定を偽らない | 全試行FLAKY、first-failure/timeout実証、欠落case/偽receipt/古いhash/不正trace拒否、run前後identity |
| 権限・入力境界 | manifestの意図しない権限追加、異常URL、既存sender/入力検査 |

操作列は8 seeds ×48 operations。実ストレージ境界の遅延を変えても同時writeが1以下となること、逆順の外部イベントで古い状態が戻らないこと、所有・回収・反復の不変条件を確認する。失敗時はseedと縮約操作列を保存する。単発のタイムアウトを故障検出と数えない。

## 4. 実行コマンドと証拠

通常手順と環境変数は [QA運用手順](qa-runbook.md)。以下は実施した主な検査。

| コマンド/実行 | 結果・証拠 |
| --- | --- |
| `node scripts/check.mjs` | 79 JavaScript構文・manifest・版整合PASS |
| `node --test tests/*.test.cjs` 相当 | 初回388件、追加後392件PASS。最終runでは遅延履歴負例を加え393件を再検査 |
| `node node_modules/@playwright/test/cli.js test` | 123/123 PASS、`artifacts/qa-hardening/browser-full-01.json`、同outputディレクトリ |
| `node scripts/qa/negative-checks.mjs` | 旧集計のassertion red、新集計FLAKY、実失敗/再試行/timeoutのtrace保存。`artifacts/negative-checks/` 各固定run |
| `node scripts/qa/mutation.mjs` | owner/dedup/failed-saveの3変異を期待したassertionで検出。`artifacts/mutation/` |
| Chromium実行ファイルを存在しない専用パスに指定して `qa:ci` | `2026-11-29T04-35-53-382Z`: preflight BLOCKED、終了2、current/公開reportが今回runに一致。製品試験未実行 |
| `node scripts/qa/run.mjs --skip-browser` | `2026-11-29T04-36-22-071Z`: 412 PASS / 136 NOT_RUN（browser123+LIVE13）、integrity=true、終了1、automatedReady=false |
| skill-creator `quick_validate.py` | canonical/installed双方VALID、同一内容。検証依存はプロジェクト作業領域へ限定 |

## 5. 修正前redと修正後green

1. 基準commit c7b9の旧集計式を隔離して実行すると、失敗→再試行成功をPASSにして `expected FLAKY, got PASS` のassertionが終了1。現集計はFLAKYを維持。実際のPlaywright失敗attemptと成功attempt両方のtraceを検証した。
2. 意図的なtimeoutでも独自contextの証拠が残ることを別probeで確認した。テスト本体のfinally到達を前提にせず、fixture teardownで保存する。
3. 独立レビューの初回LIVE-UNSENT probeでは、入力直後に自動投稿されても「前」の送信数の取得順が誤っており合格した。入力前の0と再起動後の0を分ける修正後は拒否する。
4. 独立レビューの遅延履歴probeでは、本体入力欄だけ先に表示されたとき空の履歴を0件と誤判定した。既知seed履歴の表示待ちを加えた後は送信数[1,1]を観測しno-sendが失敗。専用回帰を追加した。
5. 別所有者に同文があるだけの回収、普通のsidebarリンクを分岐元の証拠にする判定、証拠保存失敗時のbrowser cleanupを負例で修正した。

独立probeの生証拠は `D:/Codex/Projects/Split-View/work/qa-hardening-20261129/review/`。旧redは保持し、同じファイルへgreenを上書きしていない。これらはQA判定器の修正実証であり、実サイトの製品合格ではない。

## 6. 独立レビュー

別コンテキストの担当が基準commit、要件、製品/試験差分、負例、実artifactを確認。alias6件、LIVE契約、artifact形式検査は外部承認にhashを記録。14個のschema負例/正例、既存unit、worker証拠の不一致拒否を確認した。LIVE runnerレビューでは履歴待ち、同文の所有、旧group初回復元、非既定設定、見た目の列順、実frame URL、共有lock、seedの再開、cleanup等を修正した。

固定railの2枚は別担当が画像を直接確認し、重なり・欠けのない基準として承認。全画面や全言語の保証には広げない。

もう一人の別コンテキスト担当はskillを使い、現候補がリリース不可であることを正しく判定。runbook不足、current不在の意味、LIVE raw report確認、planと実行の区別を指摘し、手順とskillへ反映した。再確認では追加説明なしで日常運用でき、追加の指摘なし。canonical/installedの形式検査と契約検査を担当が独立に再実行して終了0を確認した。

最終ソースレビューは `review/live-source-review-final.json` / `.md` に記録。対象source/suiteと各ファイルhashを固定し、レビュー範囲で未対応指摘なし。5件のoffline regression成功。suiteは `ec5a1606d38760d9fcfb65794c383bb494d8dbbde802dab838f54b0096d47415`。レビューは実サイト実行の代わりではない。

## 7. 13件LIVEの対応表

最終LIVE preflightは `2026-11-29T04-38-38-838Z`、13 BLOCKED / POLICY_STOP、終了2。`artifacts/live/runs/2026-11-29T04-38-38-838Z/live.json` に候補hash・環境snapshotと停止理由を保存。packageHash/browserVersionは未検査のためnullであり、成功証拠として提出できない。

全行でrecipe・観点ごとのassertion・証拠契約を実装した。現在の候補で実サイト操作は未実行、合格は0件。POLICY_STOP preflightが起動前に停止する。過去の部分追試は [live-progress](../qa/live-progress.md) に保存し、現在のPASSへ取り込まない。

| caseId | 実装内容 | 実サイト実行 | 合格/残条件 |
| --- | --- | --- | --- |
| LIVE-NATIVE | BASE/OFF/ON検索結果/空結果、通常click、focus、profile/project menu、元画面/入力保持 | 未実行 | BLOCKED・全観点未確認 |
| LIVE-SENT | app-mode送信直後終了、同profile2再起動、本体履歴/重複/再挿入 | 未実行 | BLOCKED・送信成立を本体で要確認 |
| LIVE-UNSENT | 入力前0、本体seed読込、2再起動、原文/所有の回収、自動投稿なし | 未実行 | BLOCKED・最初の実行対象 |
| LIVE-AMBIGUOUS | 通信境界の観測、2再起動/各2復元、手動回収、非増殖 | 未実行 | BLOCKED・目的の不明段階が作れなければ止める |
| LIVE-OLD-GROUP | 旧版2列同文/一方送信、更新直後復元、2再起動/各2復元/初回との件数比較 | 未実行 | BLOCKED・全段階の観測が必要 |
| LIVE-UPGRADE | 同profile/ID/配置、旧版bytes、見た目順/両所有入力/非既定幅等設定/group/permissions | 未実行 | BLOCKED・更新UI未検証 |
| LIVE-PANES | 追加/移動/折畳/Undo/分離統合/幅、入力/添付/順序 | 未実行 | BLOCKED・添付保持も緩和せず検査 |
| LIVE-IDENTITY | new chat/URL確定/改名/分岐/再選択/非重複 | 未実行 | BLOCKED・現サイト生成URL要確認 |
| LIVE-DOTS | 実入口、内容、再選択、元入力/非重複 | 未実行 | BLOCKED・未提供ならFEATURE_UNAVAILABLE |
| LIVE-BRANCH | 指定message、子URL、本体の分岐元/履歴範囲/元入力 | 未実行 | BLOCKED・標準画面の分岐証拠が必要 |
| LIVE-TITLE | 標準履歴/別page/reload、正しいID/他会話不変/入力保持 | 未実行 | BLOCKED・現サイト保存結果要確認 |
| LIVE-PROJECT-HOME | 2projectのID/見出し/資材、折畳、2再起動、元画面往復 | 未実行 | BLOCKED・混同なしの全観点未確認 |
| LIVE-CONVERSATION-MENU | 通常/project本体menu、取消、ID/入力/添付/focus | 未実行 | BLOCKED・両種別未確認 |

## 8. 残件と再開

実サイトを止めているのは [URL判定安全停止](windows-url-detection-blocker.md)。以前のChrome起動は自動承認審査で拒否されている。今回別の経路で試していない。人に必要な最小の準備は、正式な経路で停止が解消されたことの確認と、専用profileでのQAアカウント初回ログイン。ログイン情報の共有は不要。Chrome互換の専用拡張導入も公式画面で行う。

その後、最終source/suiteに対するレビュー記録、candidate/package整合を確認してLIVE-UNSENT単独→13件→通常Chrome互換を実行する。未実行のselector/recipeは現サイト差異で止まる可能性があり、そのときSITE_CHANGEDとして診断し、基準を緩めない。

hot extension reloadは現local sideload環境で不成立。日本語IMEの実変換、Explorerの実DnDは未確認。通常入力/file pickerと区別した限定確認を残す。最終runの7反復ではloadedFrames=2、Documents=20を維持、Nodesは897→1636に増加。復帰時間208.1〜275.3ms、中央値245.6ms。GCを強制していないためretentionの原因は未確定。性能リリース閾値は複数runの分布待ちで未設定。既存メモリ軽量化・未統合試作の台帳を保持。

保護されたCI基準の初回登録とリポジトリ管理設定は未実施。現候補のworkflow/契約JSONだけで悪意あるPRの改変を防げるとはしない。詳細はrunbookの信頼境界を参照。

## 9. 日常運用

[QA運用手順](qa-runbook.md)と `split-view-qa` skillを使用する。通常変更は候補確認→qa:ci→不具合のred/修正/回帰→独立レビュー→同一候補ゲート。認証済み実サイトと配布候補は別経路。同一原因3回/15分で引継ぎを作り、結果不明な送信等は繰り返さない。

## 最終検査

- runId: `2026-11-29T04-38-40-257Z`（2026-11-29 13:38 JST開始）。`node scripts/qa/run.mjs --automated-gate` は終了 **0**。
- 通常自動検査 **528 PASS / 0 FAIL / 0 FLAKY**。内訳はNode393、保存境界7、browser123、QA/証拠/mutation/memory5。Windows追加計測を含む。必須catalog527件は全て存在してPASS。
- 未統合試作7件は別枠PASS。機械台帳の総数は **535 PASS / 13 NOT_RUN**。13件はLIVEで、最新LIVE preflightではすべてBLOCKED/POLICY_STOP。製品の `releaseReady=false`。
- sourceHash: `0b6d13400618348f988aeda6641affe63ecf354ec5800f8065790ed36e2da5c4`
- testSuiteHash: `ec5a1606d38760d9fcfb65794c383bb494d8dbbde802dab838f54b0096d47415`
- packageHash: `bbb5b4d1320be5e13cd569a09516e6663830aeca4cb60619d3ddc157c6cd5440`
- 全stage成功、`integrity=true`、ordinary gate reasons=[]。123 browser caseのreceipt/trace/PNG/worker実行bytesを検証。Windows memory 224 samplesを記録。
- 正本、固定candidate、専用upgrade配置のextensionファイルが一致。canonical/installed skillも一致。独立レビュー時のsuiteと最終suiteは同じ。
- [固定runの全結果](../artifacts/qa/2026-11-29T04-38-40-257Z/report.json)、[読める全件台帳](../artifacts/qa/2026-11-29T04-38-40-257Z/report.md)、[identity](../artifacts/qa/2026-11-29T04-38-40-257Z/identity.json)、[公開用台帳](../qa/latest-report.md)。生trace/PNG等は同runのbrowser-outputへ保存。
- setup失敗/skip-browserの負例は前掲の固定runへ保存し、最終currentは本成功runを指す。過去の別sourceの合格を流用していない。
- 実サイトの動作確認、hot reload、IME/実DnD、性能リリース閾値、保護CIの初回登録は未完了。自動化基盤のローカル検証成功と、全自動実サイト受入れの完成・製品リリース可能を区別する。
- 変更は未commit/未push。D直下にこの作業由来の新規領域を作っていない。既存の他作業profileや通常Chromeは終了していない。
