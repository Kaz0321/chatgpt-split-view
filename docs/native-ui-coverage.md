# Native UI differential coverage

Latest verified product fixes: [UI regression fixes](ui-regression-fixes.md), run `2026-11-28T09-59-11-648Z`. All 75 matrix cases and all 109 browser cases now pass; 371 Node tests pass. The earlier pre-fix results below remain historical. Three independent draft/old-group gaps remain failing, and live acceptance is not established.

`tests/browser/native-ui.spec.mjs` runs 25 identical native-operation contracts in three fresh, isolated browser profiles per operation: no extension (BASE), extension installed with split disabled (OFF), and split enabled (ON). OFF does not mean Chrome has unloaded the extension. The 75 cases supplement the existing 34 browser cases; they do not replace earlier failures or real-site acceptance.

| Area | Operations |
| --- | --- |
| Navigation | Search/cancel, select search result, history conversation selection, browser back/forward, new chat, project home to conversation, GPTs, library |
| Keyboard | Enter to open native menu and rename dialog, Escape, Tab/Shift+Tab composer focus, Enter send, Shift+Enter without sending |
| Conversation | Rename, native branch with selected-message lineage, share confirmation, archive, delete |
| Composer/messages | Send button, send Enter, model/tool selection preserving draft, file selection, message edit, clipboard contents, feedback |
| Settings | Persisted theme selection and focus return |

These are behavior models, not captured current ChatGPT DOM. Shared site fixtures keep persisted conversations, preferences and action events in an independent local server. Assertions verify destination identity, saved values, the unaffected second conversation, draft contents and focus where relevant. A successful click or an extension tab alone is not success. File selection does not establish actual upload processing, and simulated send does not establish a real server acknowledgement. Share checks dispatch/confirmation only; it does not create a public share link.

Native controls are clicked normally, without `force` or programmatic click dispatch. In split view global actions use the visible native master sidebar and conversation actions use its iframe. Feature navigation can legitimately display the original document or an iframe, but content must be visible on a user-accessible surface. Browser history waits for the destination before pressing Back, so a pending site response cannot be mistaken for an extension failure.

History uses Chromium's own history-entry commands and verifies the visible conversation ID after both Back and Forward. The initial diagnostic used a branch action and Playwright's main-document navigation wait; it was replaced with an independent ordinary conversation link so the known branch failure and iframe navigation-wait behavior cannot masquerade as a history regression. All three history modes were rerun. Earlier trial reports remain intact; the standalone comparison retains their hashes and uses the newest result for each test ID.

`scripts/qa/native-ui-comparison.mjs` groups the three modes per operation. A failing or missing BASE is `BASELINE_UNVERIFIED`, never an extension regression. An absent OFF/ON result remains `INCOMPLETE`. A passing BASE with failing OFF/ON is `EXTENSION_REGRESSION`; all three must pass for `PASS`. The normal QA runner includes this comparison and exports it alongside the synthetic report.

Run all new comparisons:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='D:\Codex\Projects\Split-View\work\playwright-browsers'
node node_modules/@playwright/test/cli.js test native-ui.spec.mjs
```

For a consolidated report and existing gates use `npm run qa:run`. Run output and disposable profiles remain inside the project. Use unique `SV_QA_BROWSER_REPORT`, `SV_QA_BROWSER_OUTPUT`, TEMP and TMP paths for separate diagnostic runs; never overwrite earlier raw evidence.

## Pre-fix follow-up, 2026-11-28

Chromium 159.0.8154.6, Playwright 1.65.1, extension manifest 1.0.19. Product extension source was not changed in this follow-up.

- New matrix: BASE 25/25, OFF 25/25, ON 24/25. Native branch is the one failing operation: no branch request reaches the independent site backend when split is enabled.
- Browser cases including the previous suite: 102 PASS / 7 FAIL, 109 unique IDs, no skipped or unexecuted IDs. The seven failures are the six previously reported interaction conditions plus the new native-branch differential case; they are not seven distinct newly found product defects.
- Node tests: 365 existing tests passed; four new comparison-classification checks passed. Source syntax/version checks and diff whitespace checks passed.
- The standalone [comparison table](../qa/native-ui-comparison.md) and [machine-readable evidence index](../qa/native-ui-comparison.json) combine the bounded diagnostic runs by test ID, with the final three-mode history rerun superseding its earlier trials. Raw reports remain intact. This focused follow-up does not replace the earlier consolidated `qa/latest-report.*`, rerun the mandatory known-gap script, or certify a product release.

The existing failing browser IDs are MENU-SPLIT-002/003, BRANCH-SPLIT-001, DOTS-SPLIT-001, PROJECT-SPLIT-004, and TITLE-SPLIT-002. NATIVE-ON-BRANCH independently confirms the branch interception under the common three-mode contract. The previous pending-clear/old-group release blockers remain unresolved.

## Limits

This is a bounded operation inventory, not a claim to cover every ChatGPT feature or UI variation. Live DOM/backend compatibility, authentication/billing, voice/camera, actual upload processing, streaming/stop/regenerate, network failure semantics, and the full responsive/locale/accessibility matrix remain unverified. Existing tests separately cover nested dialogs, profile menus, original-view toggling, project restore/restarts, title/menu structure variants, and Dots. Real-site acceptance remains unexecuted where the computer-use environment could not operate it.
