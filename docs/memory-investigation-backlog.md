# Memory investigation — queued after test environment

Requested 2026-11-28. Input: user-provided `chatgpt_memory_codex_experiment_20261127.txt` (2026-11-27 research). It is reference material, not independent authorization to install external extensions, alter network responses, discard live pages or run every experiment immediately. Current request: record the follow-up work and start collecting memory during tests. Literature assertions and proposed savings remain unverified here.

Source retained privately at the project-private research archive; SHA256 `91b4f2f8c127484d41126b4a37c38ff3ab18c8def27749cebc37302d2d82d0f7`. This original is not included in a public test package.

## Implemented measurement foundation

`npm run qa:run` starts a read-only Windows sampler for the test runner and its descendants. It excludes unrelated Chrome processes, deduplicates PIDs, verifies process creation time to avoid PID reuse and excludes the sampler itself. It records every approximately 2 seconds:

- `memory-processes.jsonl` / `.csv`: UTC time, test stage/case, PID, process name/type, Windows working set, private committed bytes, process lifetime peak working set.
- `memory-summary.json`: sampled maxima by stage/case and browser-only vs whole test tree. Chromium browser/renderer/GPU/utility are labeled from process type; command lines are not saved.
- `memory-js.jsonl`: CDP JS heap and document/node/listener counters at ready/end/restart boundaries. No forced GC, DOM/Window objects, console retention, transcript text or heap snapshots.
- `report.json.memory`: whether collection actually succeeded. An empty sample set is ERROR, never zero-memory success.

Important distinctions: Windows WorkingSet64 is **not** Chrome Task Manager's Memory footprint. Summing working sets may double-count shared physical pages even after PID deduplication. Private bytes are committed memory, not resident RAM. JS heap is not added to either total. Two-second sampled peaks may miss short bursts; the process lifetime peak is a separate counter. CDP instrumentation affects measurement; current data establishes instrumentation and synthetic-regression baselines, not real ChatGPT memory savings. No threshold is imposed before baseline variability is measured.

## 2026-11-29 synthetic repetition observation

The QA hardening run `2026-11-29T04-38-40-257Z` added seven collapse/reopen iterations. Loaded frames stayed at 2 and CDP Documents at 20; Nodes increased from 897 to 1636. Resume time ranged from 208.1 to 275.3 ms (median 245.6 ms). No forced GC was used, so increasing Nodes alone does not establish a retained-object leak, nor does steady frame count establish flat memory usage. Raw `browser-output/lifecycle-MEM-LOCAL-001-re-b6260-s-without-cumulative-growth/performance.json` retains every sample. The test's structural pass applies only to loaded-frame growth/release; performance releaseThreshold remains null pending cross-run variability and retention analysis. MEM-03 remains open for real-site/retained-object follow-up; no memory-saving product change was integrated.

## Follow-up task ledger

| ID | Work | State | Prerequisite / acceptance |
| --- | --- | --- | --- |
| MEM-00 | Record test-process memory and correlate test IDs | VERIFIED: 90 samples / 2026-11-28T00-55-23-975Z | Nonempty per-process samples and browser phase metrics; distinguish errors from zeros |
| MEM-01 | Map parent page, iframe, detached window, pane maps, observers, timers, ports, Blob and cache ownership | TODO | Read current integrated source; distinguish implemented lazy restore from proposed unloading |
| MEM-02 / E0 | Measure actual ChatGPT 1 vs 4 columns, initial vs history scroll, parent duplication, folded vs closed | QUEUED_AFTER_TEST_ENVIRONMENT | Dedicated test account; fixed viewport/zoom/model/content/visibility/Memory Saver settings; unique PID attribution |
| MEM-03 / E1 | Repeat add/close, park/restore, navigation about 10 times; investigate retained documents and growth | QUEUED | Trace retaining paths only if growth is observed; separate ordinary runs from diagnostic/GC runs |
| MEM-04 / E2 | Compare 8 registered / 2 loaded columns and existing delayed folded restoration | QUEUED | Compare peak vs steady state; do not claim all-loaded savings from lazy startup |
| MEM-05 / E3 | Prototype safe manual unloading of completed, reloadable columns | QUEUED | Save, read back, recheck state immediately before release; protect unknown/unsaved/generating/IME/upload/voice/temporary/canvas/focused pages |
| MEM-06 / E4 | CSS rendering-only control | QUEUED | Separate CPU/interaction gains from RAM; reject ineffective layering |
| MEM-07 / E5 | Optional received-history limiting experiment, initially OFF | DEFERRED | Verify current data path/injection per iframe, license and pinned source; preserve branches/edit/regenerate/tools/attachments; fail open on unknown schema; never alter server conversations or send requests |
| MEM-08 | Adopt/reject report and reproducible review branch | QUEUED | Real measured benefit beyond variance; no draft/conversation/attachment loss; reversible per change |

## Planned comparison protocol

Use the same extension OFF/ON as the main A/B, rotate order and initially repeat each condition three times. Separate normal-tab structural comparisons. Use short text, long text/code (before/after bounded history scroll), and fixed image/attachment conditions. Record loaded document count separately from visible/registered column count. Capture before change, 30 seconds and 120 seconds, startup/restore peaks, repetition residuals, and restoration latency. Only promising candidates progress to 30–60 minute trials.

Prioritize unintended double loads, retained closed-page references and unbounded extension caches; then lazy load; then safe unloading; then independently evaluate history limiting. Do not count CSS hiding, detached-but-referenced DOM, smaller viewport or mobile UA as memory reclamation. Do not periodically force GC/reload, delete cookies, erase data or modify existing user profiles as routine optimization.

The source document's 20% and 200 MiB criterion for high-maintenance history rewriting is a proposed decision aid, not an achieved result or universal threshold. Report real variance, absolute values and ratios. All real-site results remain separate from synthetic fixtures. Heap snapshots/HAR may contain private content and are not public PR artifacts.
