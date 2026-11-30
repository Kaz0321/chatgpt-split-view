# QAの入力台帳

| ファイル | 用途 |
| --- | --- |
| [requirements.json](requirements.json) | 要件と対応試験 |
| [required-cases.json](required-cases.json) | 必須caseId |
| [case-aliases.json](case-aliases.json) | 既存ケースIDの対応 |
| [history-requirements.json](history-requirements.json) | 過去の要件が現行検査へ含まれることの追跡 |
| [live-results.example.json](live-results.example.json) | 実サイト結果の形式例 |

ここには再利用する入力だけを置きます。実行結果はGitignore対象の `artifacts/qa/<runId>/`、公開用に整形した結果は `artifacts/qa/public/` に保存します。個別の調査記録はリポジトリ外の作業領域へ保存します。[QA手順](../docs/qa-runbook.md) を参照してください。
