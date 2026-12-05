# Cloud migration acceptance

Migration is NOT complete. Do not release until the existing gates pass on Cloud.

## Source

Upstream: https://github.com/Kaz0321/chatgpt-split-view
Baseline: 504cb79e85b1dbcaf562f9481477739561c350bd (main, verified remotely 2026-12-05).
Snapshot includes 14 modified tracked files and 12 untracked implementation/test files from VM working tree. Preserve them; they are unfinished user work, not accepted fixes.
Read `.agents/skills/split-view-qa/SKILL.md`, `tests/docs/qa-runbook.md`, `tests/qa/requirements.json`, `tests/qa/required-cases.json`, and `docs/development.md`.

## Setup and restart

Use current Codex Cloud, Node >=24, Python 3, full Git history, Playwright locked by package-lock.json. Run `bash scripts/cloud-setup.sh`, then `bash scripts/cloud-verify.sh`. Run Chromium with the sandbox enabled as a non-root user. Do not use API keys, paid services, credits purchases, or billable CI; stay within the existing ChatGPT Pro allowance and stop at a limit.
Publish the environment only after installation and tests have been verified. Start a fresh task from that environment and verify the same revision, dirty-file inventory, dependency versions and commands again. Commit unfinished source on a dedicated migration branch before relying on a fresh checkout. Do not trigger GitHub Actions until free capacity is verified.

## Existing blockers and pending work

- VM automatic run 2026-11-30T02-06-54-367Z: automatedReady=false, releaseReady=false. This is historical evidence, not this candidate's result.
- VM LIVE run 2026-11-29T04-38-38-838Z: all 13 cases BLOCKED/POLICY_STOP. Existing Windows URL-confidence safety stop must be resolved through its official control path with a reference and timestamp. Moving to Cloud is not a resolution. Do not edit access.state to CLEAR without actual resolution evidence.
- Dedicated QA account, exact source/suite independent approval, profile scope and account locks remain mandatory before authentication. Never transfer VM cookies or browser profiles into GitHub or published environment snapshots.
- `qa:live -- --prepare` creates isolated profiles without opening a browser. LIVE uses headed Chromium; verify a Cloud display and interactive login path. Google Chrome compatibility requires its separate channel/extension installation and exact loaded-byte proof.
- Windows process-memory collection currently returns UNSUPPORTED on Linux. `qa:ci` only adds MEM-INSTRUMENTATION on Windows. Linux PASS therefore does not prove Windows memory/IME/app-mode compatibility. Determine which OS-specific obligations remain mandatory; do not silently weaken acceptance.
- Current unfinished work includes memory-debug, hidden-pane resource lifecycle, content layout/sidebar behavior and development test selection. Preserve all added tests.
- Actual ChatGPT native menus, Canvas/review/file panels and final runtime behavior remain unverified in existing documentation.

## Secrets and evidence

Keep private trace, fixture URLs, account identity, profiles, credentials and sessions outside Git. Raw historical receipts/hashes must remain unchanged. Rebuild dependencies and browser caches; do not copy node_modules. Retain immutable evidence in access-controlled storage separate from the published setup. Old approvals are historical, not approval of the current candidate.

## Completion

Same sourceHash/testSuiteHash/packageHash must pass automated QA, all 13 LIVE cases and required Chrome/OS checks. Use `npm run qa:gate -- --live-file <private report>` for release acceptance. A plan, login, environment publication or fixture PASS alone is not acceptance. Verify a new Cloud task can continue with the VM offline. Report any remaining blocker explicitly.
