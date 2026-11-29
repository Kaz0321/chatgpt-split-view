# Staged regression and release gate

2026-11-29: 現行の手順は [QA運用手順](qa-runbook.md)、今回の実装・測定は [QA改善報告](qa-hardening-20261129.md)。以下の固定runは履歴で、現候補の成功ではない。current/参照先reportで現状を判断する。

Historical complete run: `2026-11-28T12-18-26-503Z`. The remaining three draft/old-group failures are fixed: 7/7 persistence-boundary checks, 111/111 browser cases and 371/371 Node tests pass. Total ledger: 498 PASS / 0 FAIL / 13 NOT_RUN. Later focused live acceptance passed LIVE-SENT and LIVE-UNSENT; 11 other live cases remain unexecuted. See [live evidence scope](live-draft-acceptance.md). The automated run below retains its original 13 NOT_RUN snapshot. See [draft recovery fixes and verification](draft-recovery-fixes.md). Historical run sections below are retained for comparison.

The test engineer owns this ledger and records actual results. Setup, login, a successful button click, a prototype, and a passing source-text assertion are not product acceptance.

## Mandatory behavior

Native ChatGPT must work without this extension. Installing it, leaving it disabled, or enabling split view must not block native search, results, project/profile/model/tool menus, dialogs, keyboard focus or the original view. Search must stay visible and clickable above the workspace. Dismissing it must preserve the same live iframe, composer and unsent input. Use the no-extension run as the comparison oracle; do not rewrite the oracle to match broken extension behavior.

Submitted text must not reappear as a draft after closing, restarting or restoring an old group. Unsent text must remain recoverable. An empty composer or equal strings alone never proves successful submission. Unknown text requires explicit manual recovery without automatic insertion or sending; repeated restart/group restore must not multiply candidates or conflate separate panes. These are release requirements, not statements that the current candidate satisfies them.

## Layers

1. `npm run verify`: existing pure logic, DOM doubles, persistence and Node process restart tests. Preserve all existing test files. Each executed test is included in the consolidated report. Source-contract tests remain labeled synthetic and cannot establish geometry.
2. `npm run test:browser`: Playwright against a local ChatGPT-shaped fixture, no login/network API or personal data. Run no extension, installed/disabled and split-enabled scenarios. The browser uses the actual MV3 worker, storage, content scripts and styles; only the origin in a disposable extension copy changes to loopback. Per-run provenance records original/copy hashes. This is **not** live ChatGPT or an exact replica of its frontend.
3. `npm run test:restart:gaps`: separate mandatory negative gate for pending writes and old groups. Existing `UNMET` outcomes remain FAIL in the ledger. `tests/experiments` is reported separately as **unintegrated prototype**, never used to claim a product fix.
4. Historical manual workflow (superseded by the authenticated Playwright runner in the runbook): after synthetic blockers were resolved, execute `qa/requirements.json` live cases with Computer Use in the three existing dedicated profiles. Compare baseline, candidate and same-profile upgrade. Use app mode; completely exit only the identified test Chrome and restart twice. Never use a normal personal profile. Do not upload profiles, cookies, account IDs, conversation URLs/text or screenshots in evidence. Record version, test ID and result, plus source hash/date/operator at report level.

## Run and report

Prerequisites: Node 24+, Python 3, `npm ci`, and the pinned Playwright Chromium installation (`npx playwright install chromium`). On this Windows project `PLAYWRIGHT_BROWSERS_PATH` points inside the project as below. A different Chrome for Testing can be selected with process-local `SV_QA_CHROMIUM`, but compatibility must be demonstrated by a run. The older cached build timed out in extension tests and is not the supported default. The launch uses a fresh profile, Chromium sandbox enabled, loopback-only fixture traffic; it never connects to existing Chrome.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH=Join-Path (Split-Path (Get-Location)) 'work/playwright-browsers'
npx playwright install chromium
npm run qa:run
```

Reports stay in `artifacts/qa/<unique-run>/`, including process-local TEMP, source checks, individual Node results, gap results, prototype results, browser JSON, memory CSV/JSONL, package verification and consolidated `report.json` / `report.md`. Short, unique browser profiles and extension-copy provenance stay in `artifacts/browsers/t-*/` to avoid Windows path-length problems. `artifacts/qa/latest.json` points to the latest run. Profiles are disposable and never distributed. A process-local TEMP is inherited by child tests; no system TEMP is changed. Historical receipts and the 2026-11-19 fixed extension copies are not modified.

`qa:run` generates the report even when assertions fail, and now returns nonzero unless the mandatory automated gate passes. **An automated pass is not a passing release; read `releaseReady`, counts and stages.** `npm run qa:gate` repeats the checks and exits nonzero unless every mandatory result, including live cases, passes. `--skip-browser` explicitly records browser cases NOT_RUN and cannot pass the release gate.

CI uses `--automated-gate`: all automated stages and cases must pass, while explicitly unexecuted live acceptance remains a product release blocker, not an offline CI claim. Known-gap failures fail CI rather than being marked expected/skip. Windows memory instrumentation is verified locally; the OS sampler reports UNSUPPORTED on other platforms rather than fabricated zeros.

Use the authenticated runner described in the runbook; its schema 2 evidence is required. The old `qa/live-results.example.json` is historical and cannot be filled manually to satisfy the gate. Pass it with `npm run qa:gate -- --live-file <absolute-path>`. Source hash, extension version, Chrome version, test engineer and execution date are required; mismatched/stale source evidence is rejected. Missing cases remain NOT_RUN. Do not fill PASS as a way to clear the gate. The raw JSON is the canonical management format; Markdown is generated for convenience.

## Integration and scope

`qa/requirements.json` maps requirements to existing unit files, browser cases and live acceptance IDs. The test inventory is generated from actual Node test events, so tests added to existing files are included automatically. `docs/qa-source-import.json` records the untouched old source and exact hashes of imported uncommitted work. Run from the repository root; previous worktrees and fixed QA evidence remain private and unchanged.

Known limitations must be explicit: a fixture cannot guarantee all future ChatGPT DOM layouts, server behavior, uploads, voice, billing, authentication, or send acknowledgement. Pure fixture send success is a test oracle only and is not supplied to the extension. Durable browser restart tests wait for saves; pending-write/instant-close cases are separate gates and must not be described as covered by a graceful restart. Existing app-mode component probe is not promoted to a passing gate without a successful run.

## QA environment distribution

`python scripts/package-qa.py` creates `dist/chatgpt-split-view-qa-20261128.zip` and a SHA256 receipt. This is a reproducible test-environment package, not an approved product release. It includes the existing candidate, test source, pinned dependencies, upstream Git bundle for the old-version negative control, the latest per-test report and allowlisted, sanitized synthetic evidence under `qa/evidence/`. It excludes test Chrome profiles and the private research attachment. The copied `qa/latest-report.*` is a snapshot; each new `qa:run` refreshes it. The original run directory remains the canonical immutable evidence.

The two full-restart scenarios allow 120 seconds for three browser launches and clean shutdowns. Individual launch/navigation/assertion timeouts stay bounded; this changes infrastructure allowance, not expected draft behavior.

## First completed run (2026-11-28)

`2026-11-28T00-55-23-975Z`: 386 PASS, 3 FAIL, 8 NOT_RUN. All 365 existing Node tests and all 8 local MV3 browser scenarios passed. Four of seven mandatory gap checks passed; three remain failing: pending-clear submitted text reappears (GAP-001), uncertain pending-clear text is absent from manual recovery (GAP-002), and an old group reinserts submitted text (GAP-004). Seven isolated prototype checks passed but remain unintegrated. Static/package validation passed. Memory collection passed with 90 process samples and separate JS boundary records. All eight live acceptance cases remain NOT_RUN. Automated gate correctly returned exit code 1. Resolve the three product gaps before final live acceptance or product release.

Public evidence is exported with `node scripts/qa/export-public.mjs`. Raw logs, browser profiles, account/session data, private research attachments and local provenance paths are excluded from Git. Public existing author/license attribution is preserved.

## Interaction coverage update (2026-11-28)

The subsequent [native UI matrix](native-ui-coverage.md) adds 75 cases (25 operations × BASE/OFF/ON), bringing discovery to 109 browser cases. The [native UI comparison](../qa/native-ui-comparison.md) records the focused follow-up runs separately from the older consolidated report below. `qa:run` now embeds and exports this comparison. The browser-stage process allowance is 30 minutes for the expanded inventory; individual test/assertion timeouts are unchanged. Baseline failure, missing modes and actual extension regressions are distinct outcomes.

The current browser inventory has 34 cases, including independent site-state controls for native menus, branch destination and lineage, Dots, project-home resources, and persisted native titles. The latest complete run is `2026-11-28T06-01-25-429Z`: 406 PASS / 9 FAIL / 13 NOT_RUN. Six browser interaction conditions fail in addition to the three prior draft gaps. See [density audit](test-density-audit.md), [historical work](history-audit.md), and [user reports](../qa/reported-issues.json). The initial eight-case run above remains a historical record, not the current acceptance statement.

`browser-inventory` uses Playwright discovery so parameterized tests and additional spec files cannot silently fall out of the ledger. `testSuiteHash` binds the executed tests/fixtures, QA scripts and requirement catalogs. The standalone history audit was subsequently refined to recognize the verified v1.0.13 source snapshot; the original run evidence is retained unchanged. Historical inclusion does not certify current behavior. Full history is needed to resolve historical references; missing Git objects are reported as HISTORY_UNAVAILABLE, not interpreted as absent implementation.
