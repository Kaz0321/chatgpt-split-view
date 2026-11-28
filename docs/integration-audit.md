# Source integration audit — 2026-11-28

Development branch: `qa/staged-regression-20261128`.

Fetched upstream main is `75e1a50c442d21d292dc46501f8ad2b3148ddef7` (v1.0.19). The old connected worktrees remain untouched. Their uncommitted restart candidate was imported with file SHA256 in `qa-source-import.json`; fixed 2026-11-19 QA extensions and receipts remain unchanged.

| Existing work | Integration evidence in baseline | Regression owner |
| --- | --- | --- |
| Project new chat | `266a7d8` is not an ancestor, but its patch-ID `c00905041efe80b1c084462b34e7fb560eaccdb9` exactly matches integrated `260c8c2` | core / appmode |
| Native title synchronization/rename | `abe4a57` is an ancestor | title-sync / title-rename |
| Branch URL identity | `e6da833` is an ancestor | core / appmode |
| Deferred folded pane restoration | `715e1fb` is an ancestor | lazy-restored / lifecycle |
| Native project/menu/dialog access | `21f5348` is an ancestor | native-menu / local browser NATIVE |
| Draft replay/manual backup v1.0.19 | `646c4da` is an ancestor | drafts / recovery / restart / local browser DRAFT |
| Later restart draft work | Imported **uncommitted** changes, not falsely described as upstream merged | source-import hashes / known-gaps |

These rows are an audit of discovered historical changes, not a requirement to create six environments. Passing ancestry or patch identity only proves inclusion; it does not prove behavior. The executed per-test ledger is authoritative for behavior. The separate ambiguity prototype remains unintegrated and cannot satisfy release requirements.
