# ChatGPT Split View

ChatGPTの会話を横に並べるChrome拡張です。OpenAIの公式製品ではありません。

**1.1.2 メモリ診断版 (feat/pane-memory-diagnostics)** · [更新履歴](docs/changelog.md) · [詳しい使い方](docs/usage.md)

## ウィンドウごとにメイン画面の左ペインを選ぶ

各ウィンドウで拡張の「その他の設定」を開き、「メイン画面の左ペイン」を選びます。縦長のウィンドウでは「非表示」、横長のウィンドウでは「表示」にできます。サイズを変えても選択は変わりません。[保存期間と解除方法](docs/usage.md#ウィンドウごとの左ペイン)

## 左ペインを使う

左端のバーは拡張の操作ボタンです。左ペインの中身はChatGPT本来の表示を使います。タブ管理の幅はChatGPTの左ペインに合わせます。[自動追従と手動幅の切り替え](docs/usage.md#左一覧の幅)

| ボタン | 操作 |
| :---: | --- |
| <img src="docs/assets/icons/tabs.png" width="32" alt="タブ管理"> | タブ一覧・グループを開く |
| <img src="docs/assets/icons/sidebar.png" width="32" alt="左ペイン切替"> | 左ペインを隠す／戻す |
| <img src="docs/assets/icons/add.png" width="32" alt="新しいチャット"> | 新しい会話を追加 |
| <img src="docs/assets/icons/foldAll.png" width="32" alt="全部縮小"> | 全タブを折りたたむ |
| <img src="docs/assets/icons/main.png" width="32" alt="メイン画面"> | 元のChatGPT画面へ戻る |
| <img src="docs/assets/icons/settings.png" width="32" alt="設定"> | 表示設定を開く |

## 左ペインはChatGPT本来の内容

ChatGPTの履歴・プロジェクトをそのまま表示します。拡張独自の代替一覧は作りません。左ペインの切替ボタンで表示領域だけを隠す／戻すことができます。

## タブ上部のボタン

![実際のタブ上部の操作ボタン](docs/assets/tab-toolbar.png)

| ボタン | 操作 | ボタン | 操作 |
| :---: | --- | :---: | --- |
| <img src="docs/assets/icons/move.png" width="28" alt="移動"> | 並べ替え | <img src="docs/assets/icons/reload.png" width="28" alt="更新"> | このタブを再読み込み |
| <img src="docs/assets/icons/detach.png" width="28" alt="別ウィンドウ"> | 別ウィンドウで開く | <img src="docs/assets/icons/link.png" width="28" alt="リンク"> | URLをコピー |
| <img src="docs/assets/icons/more.png" width="28" alt="会話メニュー"> | 会話メニュー | <img src="docs/assets/icons/branch.png" width="28" alt="分岐"> | 最後の回答から分岐 |
| <img src="docs/assets/icons/fold.png" width="28" alt="折りたたみ"> | 折りたたむ | <img src="docs/assets/icons/restore.png" width="28" alt="復元"> | 折りたたみを戻す |
| <img src="docs/assets/icons/wide.png" width="28" alt="幅切替"> | このタブだけ広げる | <img src="docs/assets/icons/close.png" width="28" alt="閉じる"> | タブを閉じる |

ボタンにカーソルを合わせると操作名が出ます。閉じた直近1タブは30秒以内なら元に戻せます。

## メモリを調べる

拡張のポップアップまたは「タブ管理」から[メモリ診断](docs/usage.md#メモリ診断)を開くと、メイン画面、各タブ、復元待ちのページを比較できます。

## インストール・更新

1. ソースを展開し、Chromeの `chrome://extensions` でデベロッパーモードをオン。
2. 「パッケージ化されていない拡張機能を読み込む」で **extension** フォルダーを選択。
3. ChatGPTの「分割」から開始。

更新は**未送信文を控えてから、同じフォルダーを更新 → 拡張を再読み込み → ChatGPTを再読み込み**。拡張を削除する必要はありません。

画像は拡張の操作ボタンをローカルテストで撮影したものです。実サイトの全機能の確認完了を示すものではありません。

[詳しい使い方](docs/usage.md) · [保存とプライバシー](docs/privacy.md) · [検証範囲](tests/docs/coverage.md) · [開発手順](docs/development.md) · [資料索引](docs/README.md)
