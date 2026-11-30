# ChatGPT Split View

ChatGPTの会話を横に並べるChrome拡張です。OpenAIの公式製品ではありません。

**1.0.19 ＋ main反映済み修正** · [更新履歴](docs/changelog.md) · [詳しい使い方](docs/usage.md)

## 左ペインを使う

<img src="docs/assets/left-menu.png" alt="左端の操作バーとタブ管理。タブ一覧・閉じた履歴・グループ保存の位置" width="388">

| ボタン | 操作 |
| :---: | --- |
| <img src="docs/assets/icons/tabs.png" width="32" alt="タブ管理"> | タブ一覧・グループを開く |
| <img src="docs/assets/icons/sidebar.png" width="32" alt="左ペイン切替"> | 左ペインを隠す／戻す |
| <img src="docs/assets/icons/add.png" width="32" alt="新しいチャット"> | 新しい会話を追加 |
| <img src="docs/assets/icons/foldAll.png" width="32" alt="全部縮小"> | 全タブを折りたたむ |
| <img src="docs/assets/icons/main.png" width="32" alt="メイン画面"> | 元のChatGPT画面へ戻る |
| <img src="docs/assets/icons/settings.png" width="32" alt="設定"> | 表示設定を開く |

## 左ペインを隠すと、会話が広がる

| 表示中 | 隠した後 |
| --- | --- |
| ![左ペイン表示中](docs/assets/sidebar-visible.png) | ![左ペインを隠した状態](docs/assets/sidebar-hidden.png) |

**同じボタンでもう一度表示。** 入力・添付・左ペインの幅は保持します。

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

## 「公式履歴を開く」の画面から戻る

<img src="docs/assets/fallback-return.png" alt="代替一覧の「公式履歴を開く」のすぐ下にある「メイン画面に戻る」ボタン" width="388">

**「メイン画面に戻る」を押します。** 元画面の「分割」で再び横並びにできます。

## インストール・更新

1. ソースを展開し、Chromeの `chrome://extensions` でデベロッパーモードをオン。
2. 「パッケージ化されていない拡張機能を読み込む」で **extension** フォルダーを選択。
3. ChatGPTの「分割」から開始。

更新は**未送信文を控えてから、同じフォルダーを更新 → 拡張を再読み込み → ChatGPTを再読み込み**。拡張を削除する必要はありません。

画像は実際の拡張を動かしたローカルテスト画面です。実サイトの全機能の確認完了を示すものではありません。

[詳しい使い方](docs/usage.md) · [保存とプライバシー](docs/privacy.md) · [検証範囲](tests/docs/coverage.md) · [開発手順](docs/development.md) · [資料索引](docs/README.md)
