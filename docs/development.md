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

## 少ない往復で開発する

変更中は対象のテスト名を指定し、構文・manifest検査と関連するNode試験を一度で実行します。

```sh
npm run dev:check -- core drafts lifecycle
npm test -- tests/content-layout.test.cjs
```

`dev:check` は詳細ログと候補のhash、対象テスト、終了コード、所要時間を `artifacts/dev/run-*/` に保存し、画面には短い結果を表示します。失敗時は最初の失敗箇所（見つからなければログ末尾）も表示します。テスト名は完全一致で、誤記は失敗になります。引数なしでは全Node試験を実行します。実行中にソース・試験が変わった結果は `INPUTS_CHANGED` として成功扱いしません。中断時に残る `RUNNING` は成功を意味しません。

AIに渡す情報は変更目的、差分、失敗テストと関連ログに絞ります。実行中の繰り返し照会や全ログの貼り直しを避け、完了後に結果を確認します。同じ失敗を理由なく再実行せず、次に調べる仮説を決めます。これらのスクリプトはAIを呼び出しませんが、実際のクレジット削減量は利用方法によります。

変更を固めたら `npm run dev:check` で全Node試験を確認します。配布候補では従来の `npm run qa:ci` と必要な実サイト受入れを実行します。部分試験のPASSは配布判定に使えません。全ゲートの再実行は新しい変更や未解決の失敗がある場合に行います。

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

## メモリ調査用デバッグポイント

Chrome DevTools の Console で実行コンテキストを拡張の「ChatGPT Split View」に切り替えます（通常の `top` ではなく、拡張の isolated world）。次のAPIは明示的な呼出時のみ走査し、自動収集・保存・送信・履歴保持はしません。

```js
const before = CGWWDebug.memorySnapshot();
console.table(before.panes.map(p => ({
  pane: p.label, nodes: p.frameDOM.nodes, draftChars: p.draftCodeUnits,
  backupChars: p.backupCodeUnits, ...p.resources
})));
CGWWDebug.inspectElement($0); // Elementsで選択した要素と、その配下
const after = CGWWDebug.memorySnapshot(); // 開閉・復元などの操作後
copy(JSON.stringify({before, after}, null, 2));
```

`mainDOM`、`extensionDOM`、各ペインの `chromeDOM` / `frameDOM`、Undo用に保持する `undo` を比較できます。ノード数、要素種別別の数、テキストのUTF-16コード単位数、属性数、監視・cleanup参照の保持状態を返します。下書き・退避テキストも長さだけを返し、タイトル・URL・文面・DOM参照は含めません。`inspectElement` は開いているShadow DOMも数えますが、iframe文書には入りません。ペインのiframe文書は `frameDOM` で別に計測します。

要素別の正確な使用バイト数・イベントリスナー総数は取得できません。DOM範囲は重複するため合算しないでください。`heap` は利用可能な場合のみブラウザー提供の概算JSヒープ値で、拡張専用・ペイン別の使用量ではありません。文字数もヒープ容量ではありません。監視参照の存在は動作中である証明ではなく、保持状態の手掛かりです。

既定の走査上限は範囲ごとに10万ノードです。`status: 'truncated'` は上限到達、`inaccessible` はクロスオリジン等で取得不可を示します。必要なら `{maxNodes: 200000}` を渡せます（最大100万）。大きなページの走査は一時的に処理負荷を発生させます。操作前後の比較を基本とし、常時タイマーで呼び出さないでください。正確な保持サイズやGC後の解放確認はDevToolsのMemory/Heap snapshotで調べます。DOMをコンソール変数に保持すると調査自体が解放を妨げるため、保存するのはこのAPIの数値スナップショットに限定します。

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

## CIと公開

mainへのコミット・pushはソースへの反映です。使用中のChromeへの反映には、同じ読み込み先の更新、拡張の再読み込み、ChatGPTページの再読み込みが必要です。版番号変更やGitHub Releaseの公開は別の操作であり、mainへ反映しただけでは公開済みになりません。更新履歴の「main反映済み」はこのソース反映を示します。

GitHub Actionsの自動検査は実サイトの受入れを代替しません。CIの公開成果物は今回のrunIdと一致する整形済み結果に限定します。リリース、インストール、認証済みサイト操作は通常CIで自動実行しません。

## ライセンス

[MIT License](../LICENSE)。旧名を含む保存キーと設定形式は互換性のため維持します。第三者由来の権利に関する問題は出典を確認して扱います。
