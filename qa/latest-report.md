# Split View test status
Run: 2026-11-29T16-40-29-885Z
Source SHA256: 1705313591e0d53c60b0cac430467b09c4860c36fe394056dad3ce1fce6e7272
Product release: BLOCKED
Counts: {"PASS":574,"NOT_RUN":13}

実サイトの後続確認と未完了条件は [実サイト受入れ進捗](live-progress.md) を参照。

| ID | Layer | Status | Test |
| --- | --- | --- | --- |
| QA-NEGATIVE | static | PASS | First-failure retention and real failed-attempt evidence |
| BUILD-CHECK | static | PASS | Manifest, syntax and version consistency |
| NODE-e9a1e1e73e1a | node-synthetic | PASS | new-chat root URL strips incidental noauth query but preserves unsupported mode links natively |
| NODE-914f54bd1fdc | node-synthetic | PASS | project drafts accept only same-origin explicit landing routes and derive saved conversation context |
| NODE-a476588799e3 | node-synthetic | PASS | project row new-chat buttons resolve their own project rather than the current conversation |
| NODE-a06a12edbd30 | node-synthetic | PASS | project draft cancellations and invalid routes preserve existing panes without native navigation |
| NODE-8520aa667d7b | node-synthetic | PASS | project links create drafts while ambiguous project-page buttons stay native and home stays global |
| NODE-150044f1ca7d | node-synthetic | PASS | project drafts persist separately and promote to saved conversations without reloading documents |
| NODE-98682950e0ac | node-synthetic | PASS | project links in iframe documents preserve unknown targets and modifiers |
| NODE-68a03bfc9495 | node-synthetic | PASS | multiple new drafts survive session normalization without URL deduplication |
| NODE-de54bae9c574 | node-synthetic | PASS | observed native octane root link and explicit new-chat buttons are recognized |
| NODE-f4689bffa568 | node-synthetic | PASS | logo, unrelated labels, external/mode links, downloads and disabled controls stay native |
| NODE-af10071c6d4b | node-synthetic | PASS | modifier, secondary, already-handled, original-mode and disabled interception clicks pass through |
| NODE-146c10f0220d | node-synthetic | PASS | new-chat click appends right while preserving existing pane objects and drafts |
| NODE-10ac02545653 | node-synthetic | PASS | repeated new chats create ten distinct pane IDs and retain active index in session |
| NODE-fbfa8646bdaa | node-synthetic | PASS | cancelled large-pane confirmation does not append or fall through to destructive native navigation |
| NODE-a23a3dd310bb | node-synthetic | PASS | original-view round trips preserve iframe references and original drafts |
| NODE-987d1df4c211 | node-synthetic | PASS | page overlay works without chrome.tabs or extension popup and offers one-click original/return |
| NODE-29058521f8da | node-synthetic | PASS | overlay menu opens/closes repeatedly, restores focus and has no destructive view toggle side effect |
| NODE-e5390f0064f2 | node-synthetic | PASS | overlay controls add fresh chats and apply width/equal settings directly |
| NODE-e6a00fdd480f | node-synthetic | PASS | vertical rail keeps the top free regardless of old floating coordinates |
| NODE-8093f03e8bfe | node-synthetic | PASS | new draft transition records only validated same-origin conversation URL without changing iframe source |
| NODE-f0c570535492 | node-synthetic | PASS | workspace has no box shadows or persistent toolbar; drag markers use noninteractive pseudo-elements |
| NODE-923d20b9cb31 | node-synthetic | PASS | iframe-realm new-chat button is recognized without parent Element rejection |
| NODE-39693c6212f8 | node-synthetic | PASS | Escape and outside pointer dismissal close only the menu and permit reopening |
| NODE-4732ff762359 | node-synthetic | PASS | parked titles and restore buttons are directly present without nested disclosure |
| NODE-bc3778f84ec7 | node-synthetic | PASS | restoring empty or all-parked workspace never creates an extra conversation |
| NODE-6588c8f4b3bd | node-synthetic | PASS | direct actions remain outside the closed menu and add exactly one chat from original mode |
| NODE-eb31352c6803 | node-synthetic | PASS | native default and full reset use measured outer width while manual width stays independent |
| NODE-942c99cc3e87 | node-synthetic | PASS | sidebar drag, bounds and persisted lock prevent accidental width edits |
| NODE-06b6876fc4b6 | node-synthetic | PASS | split sidebar retains its width and lock during display requests with all panes parked |
| NODE-e2bc10b74fb1 | node-synthetic | PASS | fold and restore buttons keep the document, draft, width and keyboard focus |
| NODE-a5058eb9b749 | node-synthetic | PASS | all-tab menu shows displayed folded parked and paused states and restores the selected pane only |
| NODE-a282ea421f55 | node-synthetic | PASS | restore notice lives in menu and dismisses without saving, switching or dropping panes |
| NODE-d519b9bb9283 | node-synthetic | PASS | one double-click gesture creates one new chat while later distinct clicks remain independent |
| NODE-e5dfb86d82f2 | node-synthetic | PASS | folded controls restore independent widths and focus across multiple panes |
| NODE-34d3bea0fc14 | node-synthetic | PASS | legacy parked tab returns from list and then uses only the fold control |
| NODE-78c72672e116 | node-synthetic | PASS | approved left menu keeps actions outside and settings in a closed native disclosure |
| NODE-45aa68efa017 | node-synthetic | PASS | left menu clamps narrow viewport and preserves long titles and tab statuses |
| NODE-a9c0eb509d56 | node-synthetic | PASS | compact tab name selects and right action folds without a duplicate selection button |
| NODE-716e793768d2 | node-synthetic | PASS | docked menu respects saved sidebar widths and ignores floating coordinates without deleting them |
| NODE-a66fd8f5e53e | node-synthetic | PASS | save group button reveals local-date default and cancel preserves all data |
| NODE-8d4c99659a4e | node-synthetic | PASS | original view hides the entire toolbar and menu but preserves accessible tab state |
| NODE-ec45711d7c21 | node-synthetic | PASS | original return button uses native flow and split restores the same button and draft |
| NODE-d6a30b6c1244 | node-synthetic | PASS | workspace host has no layout box or stacking context that traps the toolbar behind native sidebar |
| NODE-e8b3fd359f27 | node-synthetic | PASS | missing header puts return button before the conversation rather than after the composer |
| NODE-95c2fcf5937f | node-synthetic | PASS | return button explicitly accepts pointer events inherited as none from a native header |
| NODE-e68fdd3aa4a9 | node-synthetic | PASS | rail keeps all four actions direct and gives the board full viewport height |
| NODE-09ac380322a0 | node-synthetic | PASS | copy URL prefers live conversation, falls back to saved URL, and rejects unsent roots |
| NODE-a373f5580bd1 | node-synthetic | PASS | native conversation menu refuses generic labels, ambiguity, mismatched URLs and cross origin |
| NODE-69d32ec34603 | node-synthetic | PASS | gear opens extension options directly without changing panes or mode |
| NODE-9785c419839d | node-synthetic | PASS | repeated history display keeps both rail controls usable with the same frame and width |
| NODE-e9392fa9b5d1 | node-synthetic | PASS | split panel expands only its pane and restores original width and settings on close |
| NODE-55aafb0adb11 | node-synthetic | PASS | equalized siblings keep their width; manual split override resets on close or navigation |
| NODE-c6e451a4c9a7 | node-synthetic | PASS | wide button is reversible, preserves frame and drafts, and works without detection |
| NODE-e18e01bd6759 | node-synthetic | PASS | live layout refresh expands and restores one frame without feeding split widths into siblings |
| NODE-3f74bffa6f76 | node-synthetic | PASS | fold all retains documents, inputs, widths, active pane and hidden legacy panes; individual restore works |
| NODE-e8d81d745a35 | node-synthetic | PASS | folded close is a separate control that calls normal close without restoring |
| NODE-b58f49db3578 | node-synthetic | PASS | drag reorders both directions repeatedly and persists mixed fold state false,false,false |
| NODE-2db36f153408 | node-synthetic | PASS | drag reorders both directions repeatedly and persists mixed fold state true,true,true |
| NODE-8c4fab1429d9 | node-synthetic | PASS | drag reorders both directions repeatedly and persists mixed fold state true,false,true |
| NODE-3c2df9f9bb8a | node-synthetic | PASS | folded keyboard handle moves across visible siblings and ignores hidden legacy panes |
| NODE-4139f01e54a2 | node-synthetic | PASS | cancelled drag, foreign files/links, self-drop and mismatched ids never reorder |
| NODE-19b87bd1a09e | node-synthetic | PASS | sidebar boundary follows the board through widths, display requests and locking without intercepting input |
| NODE-f631db6e2e78 | node-synthetic | PASS | main identifies only the parent page, not an active pane or duplicate new-chat URLs |
| NODE-040a75f9506d | node-synthetic | PASS | native title reader ignores conflicting sidebar names and unrelated conversation IDs |
| NODE-dcc19a5a089e | node-synthetic | PASS | title sync updates real pane controls, folded spine and list while preserving editor focus and iframe |
| NODE-9b25e0be4e0b | node-synthetic | PASS | title reader strips menu labels and decorations rather than using action aria-label |
| NODE-60ad5912a0eb | node-synthetic | PASS | branch preparation is adjacent and idempotent; native action adopts new conversation without replacing original |
| NODE-b9928dfb5277 | node-synthetic | PASS | unarmed or cancelled navigation is never treated as branch; authentication fails closed |
| NODE-39af8617382c | node-synthetic | PASS | unidentified native branch is blocked in source and guided to preparation; source navigation is not overwritten |
| NODE-808d07aeeb49 | node-synthetic | PASS | pending branch and its drafts survive persistence without merging into original; no branch action is persisted |
| NODE-0560c5f7f7bb | node-synthetic | PASS | existing branch is reused and reordered, preparation input remains untouched |
| NODE-e44640b15386 | node-synthetic | PASS | expired branch, cancel URL import and removed source never alter original or finish preparation |
| NODE-46169f5df14b | node-synthetic | PASS | separate source columns keep independent preparation sessions and group restore retains preparation drafts |
| NODE-444fad613d36 | node-synthetic | PASS | manual branch URL import rejects changed, root, auth and inaccessible original documents |
| NODE-ab1d012162fa | node-synthetic | PASS | memory confirmation cancellation prevents branch preparation and manual URL addition |
| NODE-c3a8d57d1222 | node-synthetic | PASS | observed native provisional branch URL is adopted without reload and later follows saved URL |
| NODE-87d2f7df7361 | node-synthetic | PASS | manual import never reports placement success after cancellation or pane limit |
| NODE-078c095f8f98 | node-synthetic | PASS | provisional URL case variants share identity and cannot create preparation or a fresh imported frame |
| NODE-d736030be8ba | node-synthetic | PASS | verified rename changes native title, preserves other aliases and exact live frame/draft |
| NODE-e70d2eb99039 | node-synthetic | PASS | failed or uncertain native save keeps existing local alias and clears in-flight lock |
| NODE-c37de5bcfc07 | node-synthetic | PASS | native rename rejects live navigation, frame replacement and pane closure before committing |
| NODE-4b33d283fd68 | node-synthetic | PASS | unsupported routes and unavailable frames never rename or silently create aliases |
| NODE-ce2faa537caf | node-synthetic | PASS | blank title releases old alias without submitting a native rename |
| NODE-d86b742cb642 | node-synthetic | PASS | native attribution recovers missed and expired branch clicks without reloading either document |
| NODE-90efdc8a321a | node-synthetic | PASS | native reconciliation rejects generic links, wrong source, wrong current container and ambiguous roots |
| NODE-ab290a4cb7a2 | node-synthetic | PASS | verified attribution still refuses source navigation or source removal |
| NODE-0bfae2d8898d | node-synthetic | PASS | unidentified branch leaf is blocked in source while preparation action stays native and armed |
| NODE-9b7a3aec09d1 | node-synthetic | PASS | periodic native sync promotes provisional branch URL to saved URL without a DOM mutation |
| NODE-5859e0f1842d | node-synthetic | PASS | armed but unrelated navigation is not accepted without native branch attribution |
| NODE-ca7b0579b645 | node-synthetic | PASS | inaccessible or non-conversation preparation does not claim the source URL is displayed |
| NODE-319aa39a9de6 | node-synthetic | PASS | folded preparation notice is hidden with pane body controls |
| NODE-3b73ea6ab35b | node-synthetic | PASS | saved native navigation adopts live URL without replacing documents or restoring prior draft |
| NODE-e643d7a6263b | node-synthetic | PASS | URL metadata synchronization does not clear a destination draft already captured by recovery |
| NODE-e88cb51ddf4e | node-synthetic | PASS | saved pane native home/project navigation adopts independent draft route without replacing frame |
| NODE-4ba93d62c0ee | node-synthetic | PASS | tab list exposes multiline backups read-only and copy never changes current or other composer |
| NODE-d5a83841fa81 | node-synthetic | PASS | persisted or group-restored backups remain accessible with clipboard failure and without automatic insertion |
| NODE-1ddb465338e5 | node-synthetic | PASS | known-gap recovered snapshots distinguish absent recovery UI from per-pane manual copy |
| NODE-b230aabd7c7b | node-synthetic | PASS | external-open command creates TAB in original browser window |
| NODE-44b44c2f33eb | node-synthetic | PASS | invalid URL, external initiator and iframe initiator cannot create tabs |
| NODE-3326df645bb3 | node-synthetic | PASS | top ChatGPT tab can open extension options without creating a conversation tab |
| NODE-862728633af3 | node-synthetic | PASS | iframe initiator cannot open extension options |
| NODE-fc983a9acfd5 | node-synthetic | PASS | modern shared wrapper works without legacy message attributes and padding cap is effective |
| NODE-96d55f5565ed | node-synthetic | PASS | parent native content cap prevents responsive iframe cap shrinking text while narrow panes can wrap |
| NODE-64a0e88c0cfd | node-synthetic | PASS | pixel parsing rejects percentages, auto, CSS expressions and malformed values |
| NODE-56f2456ec4ce | node-synthetic | PASS | border-box compact padding preserves original inner width |
| NODE-a7f63d94b206 | node-synthetic | PASS | content-box cap keeps its content width, adding only measured insets |
| NODE-1a87da431791 | node-synthetic | PASS | small existing padding is never enlarged |
| NODE-cc77d3855543 | node-synthetic | PASS | border widths are separated from text and outer dimensions |
| NODE-270af2b597fc | node-synthetic | PASS | wide original versus pane text width agrees with compact gutter, scrollbar and border |
| NODE-af64e27cf63b | node-synthetic | PASS | narrow panes naturally reduce line width rather than forcing original minimum |
| NODE-b65073f0ed63 | node-synthetic | PASS | only semantic conversation ancestors with usable caps are detected |
| NODE-577a48a9aeaf | node-synthetic | PASS | unknown or unsafe message context stays untouched with explicit fallback |
| NODE-58594fca19f0 | node-synthetic | PASS | nested padding and vertical scrollbar contribute to outer cap |
| NODE-6454bfe0b946 | node-synthetic | PASS | scrollbar allowance never shrinks within one document |
| NODE-75af76ef5cff | node-synthetic | PASS | compact stylesheet is scoped and preserves pre, tables and input styles |
| NODE-7f2c87ce707f | node-synthetic | PASS | repeat measurement reads native styles, not feedback from previous compact CSS |
| NODE-bf3330215127 | node-synthetic | PASS | unchanged repeated application does not rewrite the stylesheet |
| NODE-856dc95ac644 | node-synthetic | PASS | native responsive style changes are remeasured after resize |
| NODE-f77de6382873 | node-synthetic | PASS | missing document or unsupported view returns fallback without mutation |
| NODE-bb6f59f02bca | node-synthetic | PASS | layout scheduling is coalesced and does not poll or rebuild frames |
| NODE-6bbfdfbdd40e | node-synthetic | PASS | a nested scroll container contributes its gutter without counting borders twice |
| NODE-1f08f073f209 | node-synthetic | PASS | split detector requires explicit visible native trailing panel, never text or generic popup |
| NODE-f635facb0fed | node-synthetic | PASS | document review right tabpanel expands even when trailing-sidebar flag is false |
| NODE-edc065c4fd09 | node-synthetic | PASS | Dots resources have separate canonical identities and reject foreign or mode-bearing URLs |
| NODE-4510dbf8be0c | node-synthetic | PASS | Dots restoration deduplicates resources without merging conversations or their drafts |
| NODE-04bb720e984f | node-synthetic | PASS | native width migration and lock remain typed and survive workspace restoration |
| NODE-bce309ab73bb | node-synthetic | PASS | only ChatGPT conversation URLs pass |
| NODE-0ee95efdabec | node-synthetic | PASS | settings are bounded, privacy-preserving and typed |
| NODE-c27f97b91ae1 | node-synthetic | PASS | import rejects foreign and unsupported versions |
| NODE-134ca971d3dc | node-synthetic | PASS | session restore keeps empty columns, duplicate views and visibility |
| NODE-2cc3e1a3ef9d | node-synthetic | PASS | extension keeps least-privilege manifest settings |
| NODE-e3e96c5a49c1 | node-synthetic | PASS | equal columns fill available width, respect original cap and scroll below minimum |
| NODE-1c1dbbaf5544 | node-synthetic | PASS | GPT landing URLs remain distinct from conversations and normalize resource identity |
| NODE-2c8147b07ac6 | node-synthetic | PASS | GPT routing is generic across IDs, optional slugs, query strings and trailing slashes |
| NODE-b23ed9e4f339 | node-synthetic | PASS | GPT support does not turn arbitrary ChatGPT destinations into panes |
| NODE-b37b4123b125 | node-synthetic | PASS | conversation identity handles aliases, query, trailing slash and UUID case but not distinct or local threads |
| NODE-ae144dde5210 | node-synthetic | PASS | all incoming routes reuse parked conversation before blank filling and forced addition |
| NODE-9cc35c54af59 | node-synthetic | PASS | history reopening an already open alias consumes history and selects existing even at limit |
| NODE-f735e87c6a07 | node-synthetic | PASS | new draft that acquired a URL is reused before asynchronous location synchronization |
| NODE-77ba27e6cf80 | node-synthetic | PASS | restoration merges aliases, preserves order and width, maps selected duplicate, and is idempotent |
| NODE-d9890176739a | node-synthetic | PASS | conflicting duplicate drafts survive as separate blank chats, while fresh chats remain distinct |
| NODE-0a9c8133b14f | node-synthetic | PASS | durable snapshot remaps selection after deduplication and remains stable across reload |
| NODE-53401b41d93d | node-synthetic | PASS | legacy selected blank without IDs retains selection after earlier duplicates are merged |
| NODE-8a30468858da | node-synthetic | PASS | group restore reuses folded and parked live documents, adds only missing conversations and retains unrelated tabs |
| NODE-4a4e1d14c8a7 | node-synthetic | PASS | group restoration keeps separate unsent chats and repeated restoration reuses their stable pane IDs |
| NODE-7547a9b633a9 | node-synthetic | PASS | rapid incoming URL operations share one pane and limit failure does not partially merge groups |
| NODE-8606bd5b4fb6 | node-synthetic | PASS | a saved unsent chat that has since become a conversation reuses its stable pane instead of opening a new root |
| NODE-9848980afddd | node-synthetic | PASS | GPT links and group restoration reuse a folded resource without merging its conversations |
| NODE-211c87659026 | node-synthetic | PASS | GPT resources survive durable snapshot and reload with separate conversation identity |
| NODE-3638d1593118 | node-synthetic | PASS | legacy parked group panes remain recoverable without creating new parked duplicates |
| NODE-35aa71ce7114 | node-synthetic | PASS | incoming deduplication adopts native saved route through draft ownership guard |
| NODE-3ad274eaab91 | node-synthetic | PASS | saved textarea text is recovered once without insertion, sending or reloading |
| NODE-631eebda5313 | node-synthetic | PASS | input and pagehide save text locally, including intentional clearing |
| NODE-c4dea8a02adf | node-synthetic | PASS | existing native draft is not overwritten and saved backup survives pagehide |
| NODE-f0855f8f5a03 | node-synthetic | PASS | other input fields, attachments and transcripts are not captured |
| NODE-675685cc7e76 | node-synthetic | PASS | late hydration retains recovery without inserting; cleanup releases listeners |
| NODE-65c8cb891dd0 | node-synthetic | PASS | duplicate IDs repaired, parked order widths and distinct new-chat drafts survive session restore |
| NODE-28b3d07d332c | node-synthetic | PASS | legacy sessions migrate and malformed entries do not misalign draft owners |
| NODE-2ad0268f119b | node-synthetic | PASS | separate workspace snapshots do not share objects or overwrite draft data |
| NODE-aaa96f886abf | node-synthetic | PASS | rich text paragraphs, intentional blank lines and soft breaks retain exact text |
| NODE-3262746d8d67 | node-synthetic | PASS | id-less current ChatGPT composer is supported only when unambiguous |
| NODE-665051f02ff9 | node-synthetic | PASS | unsupported composer restoration retains saved text separately from empty current input |
| NODE-0329d700e641 | node-synthetic | PASS | saved route changes back up text and never restore or capture the previous composer into a new conversation |
| NODE-73ca12f68f71 | node-synthetic | PASS | route promotion preserves live composer text as backup, never injecting it into a replacement |
| NODE-549f7f7fb171 | node-synthetic | PASS | unsupported native routes cannot capture input under a prior conversation identity |
| NODE-b9d896a0c994 | node-synthetic | PASS | different fresh project routes cannot inject cached text into an empty replacement composer |
| NODE-7affd15ea230 | node-synthetic | PASS | initial unsupported document cannot carry a cached draft into a later supported route |
| NODE-faa6987d012e | node-synthetic | PASS | same composer cleared without input is persisted before termination without pagehide |
| NODE-4bf9501dd671 | node-synthetic | PASS | route invalidation persists before termination even when no new composer mounts |
| NODE-51471389ce96 | node-synthetic | PASS | observed empty after failed send retains manual backup and same-text retry remains independent |
| NODE-a230aa83f5ba | node-synthetic | PASS | rich editor same-node clear saves empty draft without input or insertText |
| NODE-761e92a3c29a | node-synthetic | PASS | cleared submitted composer replaced before input notification never replays cached text |
| NODE-5d58d0d6db18 | node-synthetic | PASS | unsuccessful or unknown submission with empty replacement preserves uncertain text only as backup |
| NODE-7c70eefccb31 | node-synthetic | PASS | native retained draft after failed send wins on replacement and delayed detached input cannot overwrite it |
| NODE-f0e8df6b04cf | node-synthetic | PASS | repeated replacements and hide/show captures cannot inject earlier text or affect another pane |
| NODE-fc780605a484 | node-synthetic | PASS | observed clear input persists empty draft; failed send without clear preserves retry text |
| NODE-25c95def22e5 | node-synthetic | PASS | late old input event and early edit in replacement preserve the newest user edit |
| NODE-1d8ce4554166 | node-synthetic | PASS | replacement retains unobserved old composer edits in backup and never touches file objects |
| NODE-6153052f3820 | node-synthetic | PASS | rich editor recovery and replacement never issue insertText |
| NODE-319ba9cf07dd | node-synthetic | PASS | workspace does not synthesize attachment drag events or retain the rejected coordinator |
| NODE-5e195f6bf609 | node-synthetic | PASS | real initialization + group save/merge + reload preserves legacy drafts and protects original group |
| NODE-8b4e47d86580 | node-synthetic | PASS | group restore cancellation and real storage failure retain the live document and latest draft |
| NODE-55de473a8cdd | node-synthetic | PASS | restored folded panes build no iframe through initialization and repeated enabled renders; expand exactly once |
| NODE-9a2d16179da7 | node-synthetic | PASS | disabled expand/refold keeps eligibility until a visible enabled expansion |
| NODE-48b9e58e956b | node-synthetic | PASS | parked folded restore and reorder stay unloaded, selection loads without changing saved width or alias |
| NODE-35a4f14f6d75 | node-synthetic | PASS | local, provisional, new, pending branches, source panes and saved drafts retain eager behavior |
| NODE-34518c33fef7 | node-synthetic | PASS | ordinary newly added folded panes are not deferred and saved project conversations qualify |
| NODE-5b7409ce02bf | node-synthetic | PASS | group restore defers new folded panes, reuses live panes and resolves branch source exclusions before render |
| NODE-ed3deb9ad806 | node-synthetic | PASS | close deferred pane and history restoration creates a fresh expanded frame; loading metadata never persists |
| NODE-490479833de7 | node-synthetic | PASS | a new group branch wakes an existing deferred source even when omitted from the incoming group |
| NODE-fd9c1ffc3316 | node-synthetic | PASS | explicit undoClose retains folded state but loads a fresh frame as before |
| NODE-7b1b5fae9117 | node-synthetic | PASS | current project route and slugged project route defer until selected |
| NODE-c4986b6d6046 | node-synthetic | PASS | padding defaults to 12, bounds 0..12 and preserves independent width |
| NODE-1486dd9e6a44 | node-synthetic | PASS | compact padding 0 and 12 preserve content width and never enlarge native padding |
| NODE-90e42b9d38b9 | node-synthetic | PASS | fold retains exact iframe, unsent draft, position and original width |
| NODE-2284573e2325 | node-synthetic | PASS | close retains one document for 30 second Undo then disconnects resources and removes all references |
| NODE-9868fe279920 | node-synthetic | PASS | close never asks for confirmation even if confirm would reject |
| NODE-82f7c8e25cb0 | node-synthetic | PASS | closed session contains only metadata and restores with a fresh document |
| NODE-3df5064036f3 | node-synthetic | PASS | folded pane can be closed and history survives normalization |
| NODE-dff24702364a | node-synthetic | PASS | history is bounded to 200 metadata records |
| NODE-73d632dfd7d8 | node-synthetic | PASS | Undo restores exact pane object and iframe and cancels pending release |
| NODE-051121a6a7da | node-synthetic | PASS | next close releases prior retained document before owning only the newest Undo slot |
| NODE-751b201487d8 | node-synthetic | PASS | live acceptance rejects self-declared PASS without native observations and candidate artifact identity |
| NODE-18b5e96c772e | node-synthetic | PASS | LIVE runner rejects auto-post using independent history and paired ownership |
| NODE-7f6af13af20a | node-synthetic | PASS | LIVE runner rejects delayed-history-auto-post using independent history and paired ownership |
| NODE-6abe64be9ddd | node-synthetic | PASS | LIVE runner rejects wrong-owner using independent history and paired ownership |
| NODE-90a2990cf6a0 | node-synthetic | PASS | LIVE runner always closes owned browser after capture failure and retains lock after close failure |
| NODE-d8e31362ed2f | node-synthetic | PASS | LIVE branch cannot use ordinary sidebar history as native parent lineage |
| NODE-8cf461609c69 | node-synthetic | PASS | native menu button and nested action link stay native |
| NODE-8ff69f342bcb | node-synthetic | PASS | native menuitem button and nested action link stay native |
| NODE-c7ff69d85213 | node-synthetic | PASS | native menuitemcheckbox button and nested action link stay native |
| NODE-8b9104661480 | node-synthetic | PASS | native menuitemradio button and nested action link stay native |
| NODE-9dfda525c2d1 | node-synthetic | PASS | Radix native menu content without a role preserves project action links |
| NODE-ca43405812b1 | node-synthetic | PASS | composedPath native menu semantics protect a retargeted event |
| NODE-9339dc3dc770 | node-synthetic | PASS | menu new-chat action is not converted to a split-view draft |
| NODE-566b42043923 | node-synthetic | PASS | ordinary sidebar history link remains intercepted outside action menus |
| NODE-c795d5843f99 | node-synthetic | PASS | ordinary unrelated button is not classified as a native action menu |
| NODE-314dab2a4d8f | node-synthetic | PASS | embedded menu chat-link click retains native handler and propagation |
| NODE-e87620409abd | node-synthetic | PASS | portal menu and Radix positioning wrapper are elevated without rewriting inline styles |
| NODE-d86b5e606478 | node-synthetic | PASS | nested sidebar menu relaxes only its ancestor chain and removes all marks after close |
| NODE-f60f9baecded | node-synthetic | PASS | hidden, closed, non-rendered and visibility-hidden native menus are not elevated |
| NODE-3d1a4a1fc07b | node-synthetic | PASS | menu watcher excludes own marker mutations and original-mode stop restores native layout |
| NODE-e7dcfddd8bad | node-synthetic | PASS | ellipsis menu trigger nested inside history anchor stays native |
| NODE-cb8cec8f9674 | node-synthetic | PASS | newly mounted submenu layers are applied inside mutation callback without deferring a frame |
| NODE-8e22d8ed5797 | node-synthetic | PASS | GPT page links open a pane from main content while menus and modified clicks stay native |
| NODE-90d02e39f793 | node-synthetic | PASS | native dialog links and new-chat commands are not intercepted |
| NODE-039eb72d3505 | node-synthetic | PASS | native alertdialog links and new-chat commands are not intercepted |
| NODE-00517d508243 | node-synthetic | PASS | native listbox links and new-chat commands are not intercepted |
| NODE-2be93fbb7f27 | node-synthetic | PASS | native option links and new-chat commands are not intercepted |
| NODE-42e8a27cfa14 | node-synthetic | PASS | body links at the left edge and keyboard click coordinates remain native |
| NODE-498095a99537 | node-synthetic | PASS | plain project-name links open independent project pages without relying on labels |
| NODE-e114f8978f5a | node-synthetic | PASS | project creation button stays native and modal yield restores only after last nested dialog closes |
| NODE-5d92ac16db01 | node-synthetic | PASS | nonvisible dialogs and dialogs inside aria-hidden ancestors do not suspend workspace |
| NODE-db7ed006e7be | node-synthetic | PASS | native page navigation opens projects or conversations once and yields for settings |
| NODE-698b45fe9754 | node-synthetic | PASS | native created project route waits for modal dismissal and is adopted without repeating |
| NODE-bdb8e185c18e | node-synthetic | PASS | listbox popup gets menu layering and removes marks on dismiss |
| NODE-8e2b4faf6013 | node-synthetic | PASS | native navigation honors interception preference, cancels and pane limits by revealing original UI |
| NODE-e180f0061294 | node-synthetic | PASS | same-path query and fragment changes do not select or open another pane |
| NODE-dc0752e42dc0 | node-synthetic | PASS | HTML dialog without explicit ARIA role protects project and new-chat actions |
| NODE-148368d14d5e | node-synthetic | PASS | canonical project slugs and conversation aliases do not create or select duplicate routes |
| NODE-350c00054059 | node-synthetic | PASS | mode-bearing home navigation reveals original page rather than covering it |
| NODE-8089886056ba | node-synthetic | PASS | native comparison never blames the extension when the baseline fails |
| NODE-0891d3687321 | node-synthetic | PASS | native comparison does not pass an unexecuted split mode |
| NODE-b0bd3b90b696 | node-synthetic | PASS | native comparison detects installed-disabled as well as enabled regressions |
| NODE-38c460c8d8b9 | node-synthetic | PASS | native comparison requires three passing operation oracles |
| NODE-c6799b03c082 | node-synthetic | PASS | padding edits save independently and reset remains a pending change until saved |
| NODE-3be760ba6729 | node-synthetic | PASS | padding rejects out-of-range, empty and fractional inputs without writes |
| NODE-2299e20f564f | node-synthetic | PASS | settings export never includes conversation data or unknown properties |
| NODE-c865a059cd48 | node-synthetic | PASS | import validates shared schema, field types and UTF-8 file-size cap |
| NODE-12bf11a2cef5 | node-synthetic | PASS | import returns only explicitly provided allowlisted settings and ignores legacy panes |
| NODE-ec63eacc22ac | node-synthetic | PASS | Chrome bridge supports promise APIs, callback lastError and synchronous failures |
| NODE-b9ec10a9a933 | node-synthetic | PASS | load enables fields, displays saved prefs and saves only rare dirty fields |
| NODE-ddcd6bca45ec | node-synthetic | PASS | external preference changes refresh clean controls without losing unsaved edits |
| NODE-d0b956b6eaa2 | node-synthetic | PASS | an external update during initial load wins over the stale read snapshot |
| NODE-6d1937a7943f | node-synthetic | PASS | invalid widths are not saved; reverting a checkbox clears its dirty state |
| NODE-1eb0ad430c97 | node-synthetic | PASS | read failures can retry and save failures retain unsaved changes |
| NODE-89c548d54489 | node-synthetic | PASS | repeated submits issue one write and discard restores last external values |
| NODE-d6d51c578cdf | node-synthetic | PASS | settings-only import merges provided fields; explicit frequent values apply intentionally |
| NODE-8669b306429b | node-synthetic | PASS | canceled, invalid and oversized imports never write or discard unsaved changes |
| NODE-3a757d034c2e | node-synthetic | PASS | export uses saved values, strips unknown fields, cleans its download URL and keeps dirty edits |
| NODE-211189cc3bd2 | node-synthetic | PASS | options assets use external scripts/styles, associated labels and no remote resources |
| NODE-ed3ea5939500 | node-synthetic | PASS | browser script initializes through CGWWCore without CommonJS or inline handlers |
| NODE-18eb026635cd | node-synthetic | PASS | layout settings moved to options persist and invalid pane widths are rejected |
| NODE-5d525d410ea3 | node-synthetic | PASS | standard width reset can be discarded and saved without changing other preferences |
| NODE-a1f99313fbb5 | node-synthetic | PASS | pane warning preferences persist custom thresholds, reject invalid values and allow OFF with an empty field |
| NODE-69480e10d906 | node-synthetic | PASS | BOUNDARY manifest grants only local storage and top-frame ChatGPT scope |
| NODE-d348c02bccba | node-synthetic | PASS | BOUNDARY malformed and foreign navigation cannot become a conversation |
| NODE-afb16c848720 | node-synthetic | PASS | browser restart with empty session storage restores ordered panes, selection, settings, drafts and closed metadata |
| NODE-12c5dd5a13f6 | node-synthetic | PASS | automatic restore isolates host pages and concurrently opened tabs claim different saved workspaces |
| NODE-46026d57ecbf | node-synthetic | PASS | duplicate browser tab receives isolated ID and does not overwrite original |
| NODE-4d6cd6bce934 | node-synthetic | PASS | fresh home page restores previous conversation workspace but does not mix host selectors |
| NODE-d803d302ff1a | node-synthetic | PASS | reload token rejects writes from prior document and sequences reject out-of-order writes |
| NODE-808b8479d74e | node-synthetic | PASS | worker restart retains ownership and token through storage.session |
| NODE-754520409029 | node-synthetic | PASS | queued delayed saves finish in order and keep the newest state |
| NODE-20c31b61a618 | node-synthetic | PASS | failed writes preserve previous durable snapshot and queue remains usable |
| NODE-badd6f3c7086 | node-synthetic | PASS | closed tab releases ownership without deleting persistent history |
| NODE-cf60baa3795a | node-synthetic | PASS | initialization awaits durable restore, suppresses intermediate saves and ignores duplicate initialize |
| NODE-bc853aed59ea | node-synthetic | PASS | named groups preserve full snapshots, suffix duplicate names and never replace the current workspace |
| NODE-5160b17ae15b | node-synthetic | PASS | group validation and failed storage leave previous groups and live work intact |
| NODE-842ad2f50370 | node-synthetic | PASS | group names normalize width and case without overwriting and concurrent saves are serialized |
| NODE-3c138ee9fcfb | node-synthetic | PASS | state validation rejects malformed replies and bounds displayed width |
| NODE-6f98f4b652fa | node-synthetic | PASS | initial status queries active current-window ID without reading a URL |
| NODE-a698146f7fe9 | node-synthetic | PASS | disable and enable update all controls from the returned state |
| NODE-50c8585a422f | node-synthetic | PASS | new-chat columns issue add and refresh the count |
| NODE-f986de2788af | node-synthetic | PASS | width form supports native submit/Enter path, validates bounds and sends numeric value |
| NODE-64fa21160504 | node-synthetic | PASS | equal checkbox toggles state and disables manual width until switched off |
| NODE-079bb0cdd99d | node-synthetic | PASS | URL form delegates validation to content handler and clears only on success |
| NODE-4753134c4e6f | node-synthetic | PASS | hidden list renders titles as text, restores selected ID via submit and disables when empty |
| NODE-55bb7eda99ba | node-synthetic | PASS | pending commands disable controls and reject repeated clicks without duplicate messages |
| NODE-182532d9b3fe | node-synthetic | PASS | unavailable tabs show recoverable error; options still opens and retry refreshes current tab ID |
| NODE-c72abf231eee | node-synthetic | PASS | query failures, missing tabs and malformed responses do not leave popup busy |
| NODE-0990b43a8c80 | node-synthetic | PASS | options rejection is visible and does not corrupt workspace state |
| NODE-f6fe517efea1 | node-synthetic | PASS | browser branch initializes with normal promise APIs and no CommonJS |
| NODE-9279fc3c8d8b | node-synthetic | PASS | static popup is CSP-compatible, accessible, and uses native forms rather than inline handlers |
| NODE-653baf4ba92b | node-synthetic | PASS | QA preserves first failure even when retry succeeds |
| NODE-e103996c6c52 | node-synthetic | PASS | QA fails closed on missing required cases, duplicate IDs and skips |
| NODE-2e7bf0ca6f46 | node-synthetic | PASS | QA automated gate excludes live and prototype but never hides product failures |
| NODE-c3754f8535f5 | node-synthetic | PASS | QA evidence records configuration and dependency changes in suite hash |
| NODE-763392cddb80 | node-synthetic | PASS | observed host clear survives queued stale save then immediate restart without pagehide |
| NODE-1b8d790bcc16 | node-synthetic | PASS | failed save retains newest in-flight edit and retries it without reverting |
| NODE-a85974629174 | node-synthetic | PASS | switch cancellation leaves current session and documents untouched |
| NODE-356c0011ed9a | node-synthetic | PASS | switch waits for save and keeps current workspace on failed save or missing target |
| NODE-09446e5320ed | node-synthetic | PASS | switch captures edits during target read and only reloads after final successful save |
| NODE-6f93ae4c643d | node-synthetic | PASS | close retains live resource for Undo; restores draft/backups/order while history stays metadata-only |
| NODE-42489f752c0b | node-synthetic | PASS | expired undo does nothing and full history restore explains remedy without consuming history |
| NODE-94af26ea4fa8 | node-synthetic | PASS | missing storage callback times out, retains pending state and can reacquire a writer for retry |
| NODE-7574e40a621d | node-synthetic | PASS | new workspace saves old state first and uses a distinct empty workspace identifier |
| NODE-5a643b59ccad | node-synthetic | PASS | failed reload rolls session back to current workspace instead of leaving target selected |
| NODE-60caa12b6c21 | node-synthetic | PASS | automatic restore notice appears only when durable workspace replaces an absent tab session |
| NODE-f86ffaa3ef21 | node-synthetic | PASS | named group restoration saves current input before merging and after merging without reload |
| NODE-32731371aaa2 | node-synthetic | PASS | movePane reorders both directions without cloning pane objects |
| NODE-c7da20c31768 | node-synthetic | PASS | file drags and ordinary text never qualify as pane reorder |
| NODE-05f23023a9a5 | node-synthetic | PASS | UI reorder only writes CSS order, keeping iframe refs/draft/scroll |
| NODE-03bd7946518f | node-synthetic | PASS | file drop is not prevented or stopped by reorder handlers, even during pane drag |
| NODE-edb05802c8c2 | node-synthetic | PASS | Alt arrow keyboard reorder preserves hidden pane and moves selected visible pane |
| NODE-a0badc2900de | node-synthetic | PASS | restart gate proves v1.0.19 replay and corrected disk/process roundtrip |
| NODE-6e8d608888e2 | node-synthetic | PASS | restart controls retain unsent and failed/cancelled text; empty failure is manually recoverable |
| NODE-86c51cc8a4e7 | node-synthetic | PASS | old group and pre-observation shutdown retain text for recovery without replay |
| NODE-2f71e6df1ae9 | node-synthetic | PASS | SEQUENCE-1 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-17a3f1c6b8e6 | node-synthetic | PASS | SEQUENCE-7 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-74619cd24343 | node-synthetic | PASS | SEQUENCE-19 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-725f6634e11f | node-synthetic | PASS | SEQUENCE-83 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-7a3f732a98ae | node-synthetic | PASS | SEQUENCE-271 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-6ed5b8ca04e6 | node-synthetic | PASS | SEQUENCE-1024 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-030745324e25 | node-synthetic | PASS | SEQUENCE-20261129 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-691cab48f4fc | node-synthetic | PASS | SEQUENCE-4294967295 delayed/failed saves preserve ownership, order and durable recovery |
| NODE-a8edd6c4ad03 | node-synthetic | PASS | fresh inline header editor saves once and verifies the correct sidebar title |
| NODE-b115aae06689 | node-synthetic | PASS | inline editor rejects stale, wrong-title, readonly and interrupted edits |
| NODE-f820754dbf20 | node-synthetic | PASS | savedKey admits saved first-party chats and rejects non-chat/provisional/foreign URLs |
| NODE-fd3943253d4b | node-synthetic | PASS | successful rename uses Enter, fresh menu/dialog, native value events and exact row acknowledgement |
| NODE-35c3abfe5ee2 | node-synthetic | PASS | verified project saved routes share canonical chat identity, including slug and UUID normalization |
| NODE-c3edc7b2e5a0 | node-synthetic | PASS | project page can rename a canonical sidebar alias inside a parent project group |
| NODE-f8e71f1f42f7 | node-synthetic | PASS | identical title is a clean no-op |
| NODE-3f571bb7fa7b | node-synthetic | PASS | target row must have exactly one matching saved conversation and be unique |
| NODE-8d817520cd75 | node-synthetic | PASS | mismatched and ambiguous menus cannot reach the editor |
| NODE-4b1e4c35f24b | node-synthetic | PASS | dialog requires one exact owned heading, one labeled input, old value and owned submit |
| NODE-3074f654e953 | node-synthetic | PASS | already-open menu or rename dialog is not borrowed |
| NODE-d27383e49d93 | node-synthetic | PASS | an existing hidden dialog becoming visible is not borrowed |
| NODE-3f063c902191 | node-synthetic | PASS | trusted user input, navigation and invalid context interrupt waits without editing |
| NODE-24d768f97e81 | node-synthetic | PASS | no acknowledgement is bounded and carries submitted flag; exact row and closed dialog both required |
| NODE-b7fde302e967 | node-synthetic | PASS | trusted interruption during native edit never clicks Save and carries uncertain outcome |
| NODE-5fe9f31a2476 | node-synthetic | PASS | navigation and trusted user activity during acknowledgement do not retry submitted rename |
| NODE-b5820db4b2b2 | node-synthetic | PASS | trigger identity, availability and uniqueness are proved before focus |
| NODE-b2b20d6d4a99 | node-synthetic | PASS | context is rechecked after focus before opening the native menu |
| NODE-3cd218efde7b | node-synthetic | PASS | row acknowledgement cannot substitute for the existing sidebar title reader |
| NODE-87f795bdc746 | node-synthetic | PASS | document lock excludes concurrent work, is per-document and cleans up after failure |
| NODE-04fe229b79f5 | node-synthetic | PASS | current header fallback requires exact old title and never reveals hidden sidebar |
| NODE-1c3a8db55790 | node-synthetic | PASS | native title changes propagate; new documents and unchanged stale sources cannot roll back |
| NODE-e2fef9af0f0b | node-synthetic | PASS | SPA document first seeing a different conversation cannot override known name |
| NODE-b1e41c50bce6 | node-synthetic | PASS | auto titles update same-ID panes without changing drafts, widths, order or local aliases |
| NODE-e5c3c83ecbcb | node-synthetic | PASS | legacy aliases preserved, placeholders join sync; roots and GPT starts are never conversation identities |
| NODE-c81ce5cd4617 | node-synthetic | PASS | title modes survive workspace and group restoration, invalid modes discarded |
| NODE-190afdafc90a | node-synthetic | PASS | explicit verified native rename supersedes unchanged source while preserving stale-source protection |
| NODE-6c5d0d16769f | node-synthetic | PASS | pane controls share a 24px centered target and consistent neutral styling |
| NODE-7ec6968729f7 | node-synthetic | PASS | monochrome close and editable title have explicit accessible names |
| NODE-5932f30f5af8 | node-synthetic | PASS | alignment preserves the 32px header and content resize boundary |
| NODE-b563cc624faf | node-synthetic | PASS | popup status accepts extension popup only, does not return URLs or drafts |
| NODE-4a7c14ca28b2 | node-synthetic | PASS | popup commands enable and clamp widths; unknown and invalid URL rejected |
| NODE-2f8463b5b62e | node-synthetic | PASS | incoming history appends right and never hides active conversation |
| NODE-b02810b3218c | node-synthetic | PASS | reload cancel never reloads or reads draft; approve reloads chosen frame only |
| NODE-9f2f3897abe7 | node-synthetic | PASS | sidebar width leaves readable column space when narrowing |
| NODE-cd7d1abbad9e | node-synthetic | PASS | automatic opener is not clicked twice in same missing episode |
| NODE-cba10fee6c13 | node-synthetic | PASS | native parent pin is reversible and does not write existing inline styles |
| NODE-1826719df6ef | node-synthetic | PASS | source removes persistent toolbar/insertion and declares actual action popup |
| NODE-35f29c928222 | node-synthetic | PASS | split sidebar ignores legacy hide and unpin preferences and repins replacement without hiding CSS |
| NODE-b70163773844 | node-synthetic | PASS | modern native rail stays expanded at configured width across close, legacy preferences and DOM replacement |
| NODE-80fdcbe9438c | node-synthetic | PASS | sidebar observer watches native collapse and peek attributes inside the pinned panel |
| NODE-3adce1dfe480 | node-synthetic | PASS | window creation and repeated clicks use a single native window; no tabs are removed |
| NODE-ff4d6b9cc9b9 | node-synthetic | PASS | creation failure is retryable and record contains no draft or attachment data |
| NODE-f6024ad5091e | node-synthetic | PASS | untrusted senders, new chats and other workspace owners cannot detach |
| NODE-5a576b3e66b6 | node-synthetic | PASS | integration selects original workspace and only acknowledges successful save |
| NODE-d6a4f69123b3 | node-synthetic | PASS | restart retains metadata but never trusts stale tab IDs; missing source can reopen saved workspace |
| NODE-dcd36deb1b3e | node-synthetic | PASS | changed conversation and unknown token retain child without integrating |
| NODE-ad3547d20ef7 | node-synthetic | PASS | folded state and original width survive durable normalization independently of parking |
| NODE-5d45f1c3efe0 | node-synthetic | PASS | same-realm history links are detected |
| NODE-d29885019254 | node-synthetic | PASS | folded spines reserve 32px and keep iframe references while equalizing expanded columns |
| NODE-8b9e0d4eb65a | node-synthetic | PASS | iframe-realm history links are detected without parent instanceof rejection |
| NODE-9287fee6aef8 | node-synthetic | PASS | embedded _blank chat link is intercepted rather than opening a browser tab/window |
| NODE-e55e216b93bd | node-synthetic | PASS | column cap uses measured outer geometry, not the content maximum directly |
| NODE-d06f887bca4a | node-synthetic | PASS | unknown content uses a manual outer-width limit, not a claimed native max |
| NODE-29e39cfdf587 | node-synthetic | PASS | manual 320px width survives preferences and session normalization |
| NODE-486caa4bede5 | node-synthetic | PASS | current ds-sidebar is explicitly hidden even before geometry is available |
| NODE-2e91f6cbc612 | node-synthetic | PASS | new embedded navigation is observed after load without depending on parent pinning |
| NODE-4a45ce594b83 | node-synthetic | PASS | expanded ASIDE sidebar remains recognized without a matching test id |
| NODE-381d199e295b | node-synthetic | PASS | equal-width calculations cover 1-8 panes, resize, min/cap and hidden-pane count |
| NODE-a0ffcf46465c | node-synthetic | PASS | equal-width toggle and repeated resize preserve iframe objects, URLs and draft data |
| NODE-a274a7505d32 | node-synthetic | PASS | descendant navigation added after load is marked when parent pinning is off |
| NODE-6ca8dc4400da | node-synthetic | PASS | cross-origin or unavailable embedded documents are not modified |
| NODE-aae77a410606 | node-synthetic | PASS | embedded Ctrl/Meta/Alt clicks and external links keep native browser behavior |
| NODE-753778514931 | node-synthetic | PASS | stylesheet finishing after DOM mutation rechecks generic iframe navigation |
| NODE-13d487e1b0f6 | node-synthetic | PASS | iframe viewport resize rechecks navigation with parent pinning disabled |
| NODE-5058023761b6 | node-synthetic | PASS | offscreen iframe stylesheet load does not depend on animation-frame delivery |
| NODE-762cb81f4657 | node-synthetic | PASS | responsive measurement updates ten columns without reloading or replacing their documents |
| NODE-26878ff0e9c9 | node-synthetic | PASS | unknown conversation keeps outer limit explicit and same frame can become detected later |
| NODE-bdad860d4cc5 | node-synthetic | PASS | content measurement coalesces repeated events into one timer |
| NODE-7a10a01a4cd7 | node-synthetic | PASS | embedded boundary treatment is removed when navigation is shown again |
| GAP-001 | node-synthetic | PASS | pending clear: submitted text must not auto-restore |
| GAP-002 | node-synthetic | PASS | pending clear: uncertain text must remain available for manual recovery |
| GAP-003 | node-synthetic | PASS | pending clear: separate unsent pane remains recoverable without replay |
| GAP-004 | node-synthetic | PASS | old group: submitted pane must not auto-restore sent text |
| GAP-005 | node-synthetic | PASS | old group: submitted pane backup is manually available |
| GAP-006 | node-synthetic | PASS | old group: truly unsent pane remains recoverable without replay |
| GAP-007 | node-synthetic | PASS | old group: unsent backup remains manually available without mixing panes |
| PROTOTYPE-a2bf9e6456 | unintegrated-prototype | PASS | before send and acknowledged send before clear/save yield byte-identical durable snapshots |
| PROTOTYPE-3d6ca6dafa | unintegrated-prototype | PASS | second startup and repeated old-group import have stable candidate counts and bytes |
| PROTOTYPE-e470c55412 | unintegrated-prototype | PASS | same text in another pane, new-chat pane and separate workspace is never merged |
| PROTOTYPE-a3de66422a | unintegrated-prototype | PASS | current-document new edit and native unsent composer stay untouched by old recovery |
| PROTOTYPE-186245f0ea | unintegrated-prototype | PASS | manual edits back to identical wording remain live; fresh persisted draft is ambiguous next epoch |
| PROTOTYPE-f58730eb81 | unintegrated-prototype | PASS | atomic proposal preserves source on failed persistence and retries without duplication |
| PROTOTYPE-77d3b61d24 | unintegrated-prototype | PASS | unstable owner identity is rejected rather than falling back to text or root URL |
| BRANCH-SPLIT-005 | chromium-local-mv3 | PASS | BRANCH-SPLIT-005 source action safely guides to an existing preparation before a deliberate native branch |
| BRANCH-SPLIT-006 | chromium-local-mv3 | PASS | BRANCH-SPLIT-006 uncertain message menu preserves the source and guides native branching into preparation |
| BRANCH-SPLIT-007 | chromium-local-mv3 | PASS | BRANCH-SPLIT-007 existing preparation text and attachment are not overwritten by a source action |
| BRANCH-SPLIT-008 | chromium-local-mv3 | PASS | BRANCH-SPLIT-008 dismissing the extra-pane warning prevents native branch and preserves the source |
| EVIDENCE-001 | chromium-local-mv3 | PASS | EVIDENCE-001 traces include new windows and every full context restart |
| TITLE-SPLIT-004 | chromium-local-mv3 | PASS | TITLE-SPLIT-004 current inline header rename persists without changing other chats or drafts |
| BRANCH-SPLIT-004 | chromium-local-mv3 | PASS | BRANCH-SPLIT-004 current keyed turns and pointer menus keep the source and select the exact turn |
| MENU-IFRAME-001 | chromium-local-mv3 | PASS | MENU-IFRAME-001 native title menu is usable inside the same split document |
| MENU-BASE-001 | chromium-local-mv3 | PASS | MENU-BASE-001 no extension: aria menu opens for the selected conversation |
| MENU-SPLIT-001 | chromium-local-mv3 | PASS | MENU-SPLIT-001 split ellipsis: aria menu opens for the selected conversation |
| MENU-BASE-002 | chromium-local-mv3 | PASS | MENU-BASE-002 no extension: title menu opens for the selected conversation |
| MENU-SPLIT-002 | chromium-local-mv3 | PASS | MENU-SPLIT-002 split ellipsis: title menu opens for the selected conversation |
| MENU-BASE-003 | chromium-local-mv3 | PASS | MENU-BASE-003 no extension: pointer menu opens for the selected conversation |
| MENU-SPLIT-003 | chromium-local-mv3 | PASS | MENU-SPLIT-003 split ellipsis: pointer menu opens for the selected conversation |
| MENU-BASE-004 | chromium-local-mv3 | PASS | MENU-BASE-004 no extension: actions-ja menu opens for the selected conversation |
| MENU-SPLIT-004 | chromium-local-mv3 | PASS | MENU-SPLIT-004 split ellipsis: actions-ja menu opens for the selected conversation |
| MENU-BASE-005 | chromium-local-mv3 | PASS | MENU-BASE-005 no extension: actions-en menu opens for the selected conversation |
| MENU-SPLIT-005 | chromium-local-mv3 | PASS | MENU-SPLIT-005 split ellipsis: actions-en menu opens for the selected conversation |
| BRANCH-BASE-001 | chromium-local-mv3 | PASS | BRANCH-BASE-001 no extension: native branch persists selected-message lineage and destination |
| BRANCH-SPLIT-001 | chromium-local-mv3 | PASS | BRANCH-SPLIT-001 native branch click opens the actual child beside the unchanged source |
| BRANCH-SPLIT-002 | chromium-local-mv3 | PASS | BRANCH-SPLIT-002 documented preparation then native action adopts a different child ID |
| DOTS-BASE-001 | chromium-local-mv3 | PASS | DOTS-BASE-001 no extension: Dots entry shows distinct dot identity and body |
| BRANCH-SPLIT-003 | chromium-local-mv3 | PASS | BRANCH-SPLIT-003 mismatched native ancestry must not confirm an unrelated branch |
| DOTS-SPLIT-001 | chromium-local-mv3 | PASS | DOTS-SPLIT-001 Dots opens its own split tab and preserves the current chat |
| PROJECT-BASE-001 | chromium-local-mv3 | PASS | PROJECT-BASE-001 no extension: anchor project home has matching resources |
| PROJECT-SPLIT-001 | chromium-local-mv3 | PASS | PROJECT-SPLIT-001 anchor project home opens correct content without hiding the source |
| PROJECT-BASE-002 | chromium-local-mv3 | PASS | PROJECT-BASE-002 no extension: spa project home has matching resources |
| PROJECT-SPLIT-002 | chromium-local-mv3 | PASS | PROJECT-SPLIT-002 spa project home opens correct content without hiding the source |
| PROJECT-SPLIT-003 | chromium-local-mv3 | PASS | PROJECT-SPLIT-003 project home returns after original-view toggle, fold and restore |
| PROJECT-SPLIT-004 | chromium-local-mv3 | PASS | PROJECT-SPLIT-004 repeated project-home entry reselects the resource instead of duplicating tabs |
| PROJECT-SPLIT-005 | chromium-local-mv3 | PASS | PROJECT-SPLIT-005 project home and resources survive two full browser restarts |
| TITLE-BASE-001 | chromium-local-mv3 | PASS | TITLE-BASE-001 no extension: group native rename persists to the correct chat |
| TITLE-SPLIT-001 | chromium-local-mv3 | PASS | TITLE-SPLIT-001 group tab rename persists to native chat and preserves draft |
| TITLE-BASE-002 | chromium-local-mv3 | PASS | TITLE-BASE-002 no extension: plain-row native rename persists to the correct chat |
| TITLE-SPLIT-002 | chromium-local-mv3 | PASS | TITLE-SPLIT-002 plain-row tab rename persists to native chat and preserves draft |
| TITLE-SPLIT-003 | chromium-local-mv3 | PASS | TITLE-SPLIT-003 rejected site save does not become a successful local alias |
| TITLE-IFRAME-001 | chromium-local-mv3 | PASS | TITLE-IFRAME-001 native plain-row rename works and propagates back to the split title |
| LEFT-CONTROLS-001 | chromium-local-mv3 | PASS | LEFT-CONTROLS-001 logo-adjacent split return keeps rail order and documents across repeated toggles |
| LEFT-CONTROLS-002 | chromium-local-mv3 | PASS | LEFT-CONTROLS-002 first-pane icon tooltip is outside scroll clips and supports keyboard focus |
| LEFT-SIDEBAR-001 | chromium-local-mv3 | PASS | LEFT-SIDEBAR-001 native expanded shell has no extension-induced gap or horizontal scrollbar |
| LEFT-SIDEBAR-002 | chromium-local-mv3 | PASS | LEFT-SIDEBAR-002 native collapsed shell has no extension-induced gap or horizontal scrollbar |
| LEFT-SIDEBAR-003 | chromium-local-mv3 | PASS | LEFT-SIDEBAR-003 native hover tooltip is actually visible over the split board |
| LEFT-SIDEBAR-004 | chromium-local-mv3 | PASS | LEFT-SIDEBAR-004 repeated main transitions retain rail positions and put split beside native logo |
| MV3-001 | chromium-local-mv3 | PASS | MV3-001 worker termination resumes durable saving and cold reload preserves recovery |
| MEM-LOCAL-001 | chromium-local-mv3 | PASS | MEM-LOCAL-001 repeated pane collapse and close release loaded frames without cumulative growth |
| NATIVE-BASE-RENAME | chromium-local-mv3 | PASS | NATIVE-BASE-RENAME identical native UI contract (BASE) |
| NATIVE-BASE-BRANCH | chromium-local-mv3 | PASS | NATIVE-BASE-BRANCH identical native UI contract (BASE) |
| NATIVE-BASE-TAB-FOCUS | chromium-local-mv3 | PASS | NATIVE-BASE-TAB-FOCUS identical native UI contract (BASE) |
| NATIVE-BASE-BACK-FORWARD | chromium-local-mv3 | PASS | NATIVE-BASE-BACK-FORWARD identical native UI contract (BASE) |
| NATIVE-BASE-NEW-CHAT | chromium-local-mv3 | PASS | NATIVE-BASE-NEW-CHAT identical native UI contract (BASE) |
| NATIVE-BASE-SEARCH-CANCEL | chromium-local-mv3 | PASS | NATIVE-BASE-SEARCH-CANCEL identical native UI contract (BASE) |
| NATIVE-BASE-SEARCH-SELECT | chromium-local-mv3 | PASS | NATIVE-BASE-SEARCH-SELECT identical native UI contract (BASE) |
| NATIVE-BASE-KEYBOARD-MENU | chromium-local-mv3 | PASS | NATIVE-BASE-KEYBOARD-MENU identical native UI contract (BASE) |
| NATIVE-BASE-SETTINGS | chromium-local-mv3 | PASS | NATIVE-BASE-SETTINGS identical native UI contract (BASE) |
| NATIVE-BASE-MODEL | chromium-local-mv3 | PASS | NATIVE-BASE-MODEL identical native UI contract (BASE) |
| NATIVE-BASE-TOOL | chromium-local-mv3 | PASS | NATIVE-BASE-TOOL identical native UI contract (BASE) |
| NATIVE-BASE-SEND-BUTTON | chromium-local-mv3 | PASS | NATIVE-BASE-SEND-BUTTON identical native UI contract (BASE) |
| NATIVE-BASE-SEND-ENTER | chromium-local-mv3 | PASS | NATIVE-BASE-SEND-ENTER identical native UI contract (BASE) |
| NATIVE-BASE-MULTILINE | chromium-local-mv3 | PASS | NATIVE-BASE-MULTILINE identical native UI contract (BASE) |
| NATIVE-BASE-UPLOAD | chromium-local-mv3 | PASS | NATIVE-BASE-UPLOAD identical native UI contract (BASE) |
| NATIVE-BASE-EDIT | chromium-local-mv3 | PASS | NATIVE-BASE-EDIT identical native UI contract (BASE) |
| NATIVE-BASE-COPY | chromium-local-mv3 | PASS | NATIVE-BASE-COPY identical native UI contract (BASE) |
| NATIVE-BASE-FEEDBACK | chromium-local-mv3 | PASS | NATIVE-BASE-FEEDBACK identical native UI contract (BASE) |
| NATIVE-BASE-SHARE | chromium-local-mv3 | PASS | NATIVE-BASE-SHARE identical native UI contract (BASE) |
| NATIVE-BASE-ARCHIVE | chromium-local-mv3 | PASS | NATIVE-BASE-ARCHIVE identical native UI contract (BASE) |
| NATIVE-BASE-DELETE | chromium-local-mv3 | PASS | NATIVE-BASE-DELETE identical native UI contract (BASE) |
| NATIVE-BASE-GPTS | chromium-local-mv3 | PASS | NATIVE-BASE-GPTS identical native UI contract (BASE) |
| NATIVE-BASE-LIBRARY | chromium-local-mv3 | PASS | NATIVE-BASE-LIBRARY identical native UI contract (BASE) |
| NATIVE-BASE-HISTORY | chromium-local-mv3 | PASS | NATIVE-BASE-HISTORY identical native UI contract (BASE) |
| NATIVE-BASE-PROJECT | chromium-local-mv3 | PASS | NATIVE-BASE-PROJECT identical native UI contract (BASE) |
| NATIVE-OFF-RENAME | chromium-local-mv3 | PASS | NATIVE-OFF-RENAME identical native UI contract (OFF) |
| NATIVE-OFF-BRANCH | chromium-local-mv3 | PASS | NATIVE-OFF-BRANCH identical native UI contract (OFF) |
| NATIVE-OFF-TAB-FOCUS | chromium-local-mv3 | PASS | NATIVE-OFF-TAB-FOCUS identical native UI contract (OFF) |
| NATIVE-OFF-BACK-FORWARD | chromium-local-mv3 | PASS | NATIVE-OFF-BACK-FORWARD identical native UI contract (OFF) |
| NATIVE-OFF-NEW-CHAT | chromium-local-mv3 | PASS | NATIVE-OFF-NEW-CHAT identical native UI contract (OFF) |
| NATIVE-OFF-SEARCH-CANCEL | chromium-local-mv3 | PASS | NATIVE-OFF-SEARCH-CANCEL identical native UI contract (OFF) |
| NATIVE-OFF-SEARCH-SELECT | chromium-local-mv3 | PASS | NATIVE-OFF-SEARCH-SELECT identical native UI contract (OFF) |
| NATIVE-OFF-KEYBOARD-MENU | chromium-local-mv3 | PASS | NATIVE-OFF-KEYBOARD-MENU identical native UI contract (OFF) |
| NATIVE-OFF-SETTINGS | chromium-local-mv3 | PASS | NATIVE-OFF-SETTINGS identical native UI contract (OFF) |
| NATIVE-OFF-MODEL | chromium-local-mv3 | PASS | NATIVE-OFF-MODEL identical native UI contract (OFF) |
| NATIVE-OFF-TOOL | chromium-local-mv3 | PASS | NATIVE-OFF-TOOL identical native UI contract (OFF) |
| NATIVE-OFF-SEND-BUTTON | chromium-local-mv3 | PASS | NATIVE-OFF-SEND-BUTTON identical native UI contract (OFF) |
| NATIVE-OFF-SEND-ENTER | chromium-local-mv3 | PASS | NATIVE-OFF-SEND-ENTER identical native UI contract (OFF) |
| NATIVE-OFF-MULTILINE | chromium-local-mv3 | PASS | NATIVE-OFF-MULTILINE identical native UI contract (OFF) |
| NATIVE-OFF-UPLOAD | chromium-local-mv3 | PASS | NATIVE-OFF-UPLOAD identical native UI contract (OFF) |
| NATIVE-OFF-EDIT | chromium-local-mv3 | PASS | NATIVE-OFF-EDIT identical native UI contract (OFF) |
| NATIVE-OFF-COPY | chromium-local-mv3 | PASS | NATIVE-OFF-COPY identical native UI contract (OFF) |
| NATIVE-OFF-FEEDBACK | chromium-local-mv3 | PASS | NATIVE-OFF-FEEDBACK identical native UI contract (OFF) |
| NATIVE-OFF-SHARE | chromium-local-mv3 | PASS | NATIVE-OFF-SHARE identical native UI contract (OFF) |
| NATIVE-OFF-ARCHIVE | chromium-local-mv3 | PASS | NATIVE-OFF-ARCHIVE identical native UI contract (OFF) |
| NATIVE-OFF-DELETE | chromium-local-mv3 | PASS | NATIVE-OFF-DELETE identical native UI contract (OFF) |
| NATIVE-OFF-GPTS | chromium-local-mv3 | PASS | NATIVE-OFF-GPTS identical native UI contract (OFF) |
| NATIVE-OFF-LIBRARY | chromium-local-mv3 | PASS | NATIVE-OFF-LIBRARY identical native UI contract (OFF) |
| NATIVE-OFF-HISTORY | chromium-local-mv3 | PASS | NATIVE-OFF-HISTORY identical native UI contract (OFF) |
| NATIVE-OFF-PROJECT | chromium-local-mv3 | PASS | NATIVE-OFF-PROJECT identical native UI contract (OFF) |
| NATIVE-ON-RENAME | chromium-local-mv3 | PASS | NATIVE-ON-RENAME identical native UI contract (ON) |
| NATIVE-ON-BRANCH | chromium-local-mv3 | PASS | NATIVE-ON-BRANCH identical native UI contract (ON) |
| NATIVE-ON-TAB-FOCUS | chromium-local-mv3 | PASS | NATIVE-ON-TAB-FOCUS identical native UI contract (ON) |
| NATIVE-ON-BACK-FORWARD | chromium-local-mv3 | PASS | NATIVE-ON-BACK-FORWARD identical native UI contract (ON) |
| NATIVE-ON-NEW-CHAT | chromium-local-mv3 | PASS | NATIVE-ON-NEW-CHAT identical native UI contract (ON) |
| NATIVE-ON-SEARCH-CANCEL | chromium-local-mv3 | PASS | NATIVE-ON-SEARCH-CANCEL identical native UI contract (ON) |
| NATIVE-ON-SEARCH-SELECT | chromium-local-mv3 | PASS | NATIVE-ON-SEARCH-SELECT identical native UI contract (ON) |
| NATIVE-ON-KEYBOARD-MENU | chromium-local-mv3 | PASS | NATIVE-ON-KEYBOARD-MENU identical native UI contract (ON) |
| NATIVE-ON-SETTINGS | chromium-local-mv3 | PASS | NATIVE-ON-SETTINGS identical native UI contract (ON) |
| NATIVE-ON-MODEL | chromium-local-mv3 | PASS | NATIVE-ON-MODEL identical native UI contract (ON) |
| NATIVE-ON-TOOL | chromium-local-mv3 | PASS | NATIVE-ON-TOOL identical native UI contract (ON) |
| NATIVE-ON-SEND-BUTTON | chromium-local-mv3 | PASS | NATIVE-ON-SEND-BUTTON identical native UI contract (ON) |
| NATIVE-ON-SEND-ENTER | chromium-local-mv3 | PASS | NATIVE-ON-SEND-ENTER identical native UI contract (ON) |
| NATIVE-ON-MULTILINE | chromium-local-mv3 | PASS | NATIVE-ON-MULTILINE identical native UI contract (ON) |
| NATIVE-ON-UPLOAD | chromium-local-mv3 | PASS | NATIVE-ON-UPLOAD identical native UI contract (ON) |
| NATIVE-ON-EDIT | chromium-local-mv3 | PASS | NATIVE-ON-EDIT identical native UI contract (ON) |
| NATIVE-ON-COPY | chromium-local-mv3 | PASS | NATIVE-ON-COPY identical native UI contract (ON) |
| NATIVE-ON-FEEDBACK | chromium-local-mv3 | PASS | NATIVE-ON-FEEDBACK identical native UI contract (ON) |
| NATIVE-ON-SHARE | chromium-local-mv3 | PASS | NATIVE-ON-SHARE identical native UI contract (ON) |
| NATIVE-ON-ARCHIVE | chromium-local-mv3 | PASS | NATIVE-ON-ARCHIVE identical native UI contract (ON) |
| NATIVE-ON-DELETE | chromium-local-mv3 | PASS | NATIVE-ON-DELETE identical native UI contract (ON) |
| NATIVE-ON-GPTS | chromium-local-mv3 | PASS | NATIVE-ON-GPTS identical native UI contract (ON) |
| NATIVE-ON-LIBRARY | chromium-local-mv3 | PASS | NATIVE-ON-LIBRARY identical native UI contract (ON) |
| NATIVE-ON-HISTORY | chromium-local-mv3 | PASS | NATIVE-ON-HISTORY identical native UI contract (ON) |
| NATIVE-ON-PROJECT | chromium-local-mv3 | PASS | NATIVE-ON-PROJECT identical native UI contract (ON) |
| PANES-UNDO-ATTACHMENT-001 | chromium-local-mv3 | PASS | PANES-UNDO-ATTACHMENT-001 close and immediate Undo retain the selected attachment and recover text without sending |
| PANES-UNDO-ATTACHMENT-002 | chromium-local-mv3 | PASS | PANES-UNDO-ATTACHMENT-002 undo reuses the exact live document and attachment bytes |
| PANES-UNDO-ATTACHMENT-003 | chromium-local-mv3 | PASS | PANES-UNDO-ATTACHMENT-003 sidebar reuses the exact live document and attachment bytes |
| PANES-UNDO-ATTACHMENT-004 | chromium-local-mv3 | PASS | PANES-UNDO-ATTACHMENT-004 history reuses the exact live document and attachment bytes |
| PANES-UNDO-ATTACHMENT-005 | chromium-local-mv3 | PASS | PANES-UNDO-ATTACHMENT-005 group reuses the exact live document and attachment bytes |
| PANES-UNDO-ATTACHMENT-006 | chromium-local-mv3 | PASS | PANES-UNDO-ATTACHMENT-006 group-new-chat reuses the exact live document and attachment bytes |
| PANE-WARNING-001 | chromium-local-mv3 | PASS | PANE-WARNING-001 saved threshold and OFF control actual additions and retain the custom value |
| NATIVE-001 | chromium-local-mv3 | PASS | NATIVE-001 extension absent: search, keyboard, menus and composer operate |
| NATIVE-002 | chromium-local-mv3 | PASS | NATIVE-002 extension installed but disabled: native search remains usable |
| NATIVE-003 | chromium-local-mv3 | PASS | NATIVE-003 active split: search dialog hit testing, nested dialogs and live draft preservation |
| NATIVE-004 | chromium-local-mv3 | PASS | NATIVE-004 active split: project dialog and profile menu stay clickable |
| NATIVE-005 | chromium-local-mv3 | PASS | NATIVE-005 original view returns without replacing split composer |
| DRAFT-001 | chromium-local-mv3 | PASS | DRAFT-001 simulated send clears same editor and stays empty after two full browser restarts |
| DRAFT-002 | chromium-local-mv3 | PASS | DRAFT-002 unsent text survives two full browser restarts |
| DRAFT-003 | chromium-local-mv3 | PASS | DRAFT-003 failed send preserves text and host editor replacement does not replay |
| DRAFT-004 | chromium-local-mv3 | PASS | DRAFT-004 old group sent text remains manually recoverable across repeated restores and restarts |
| DRAFT-005 | chromium-local-mv3 | PASS | DRAFT-005 old group unsent text remains manually recoverable across repeated restores and restarts |
| NATIVE-RETURN-006 | chromium-local-mv3 | PASS | NATIVE-RETURN-006 native modal keeps the return control inside the inert app until cancellation |
| NATIVE-RETURN-007 | chromium-local-mv3 | PASS | NATIVE-RETURN-007 HTML dialog close restores a deferred return button without another site mutation |
| NATIVE-RETURN-001 | chromium-local-mv3 | PASS | NATIVE-RETURN-001 replace route keeps the split return control reachable and preserves the same draft |
| NATIVE-RETURN-002 | chromium-local-mv3 | PASS | NATIVE-RETURN-002 retained-hidden route keeps the split return control reachable and preserves the same draft |
| NATIVE-RETURN-003 | chromium-local-mv3 | PASS | NATIVE-RETURN-003 hidden-ancestor route keeps the split return control reachable and preserves the same draft |
| NATIVE-RETURN-004 | chromium-local-mv3 | PASS | NATIVE-RETURN-004 replace-body route keeps the split return control reachable and preserves the same draft |
| NATIVE-RETURN-005 | chromium-local-mv3 | PASS | NATIVE-RETURN-005 temporarily-hidden-body route keeps the split return control reachable and preserves the same draft |
| SIDEBAR-ALWAYS-001 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-001 split reveals the native collapsed sidebar without changing source draft or file |
| SIDEBAR-ALWAYS-002 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-002 split reveals the native hidden sidebar without changing source draft or file |
| SIDEBAR-ALWAYS-003 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-003 native and extension close cannot hide split navigation, and main restores native control |
| SIDEBAR-ALWAYS-004 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-004 an unresponsive native opener is attempted at most once per unchanged hidden episode |
| SIDEBAR-ALWAYS-005 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-005 old imported hide and unpin preferences do not hide native navigation in split |
| SIDEBAR-ALWAYS-006 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-006 unavailable native history leaves an honest usable limited list without repeated automatic opening |
| SIDEBAR-ALWAYS-007 | chromium-local-mv3 | PASS | SIDEBAR-ALWAYS-007 unchanged unavailable native history does not re-click when sidebar DOM temporarily unmounts |
| SIDEBAR-FLEX-001 | chromium-local-mv3 | PASS | SIDEBAR-FLEX-001 app-shell overflow wrapper remains tall and project home opens in split mode |
| SIDEBAR-LOCK-001 | chromium-local-mv3 | PASS | SIDEBAR-LOCK-001 ja native opener expands marked collapsed content rather than trusting forced width |
| SIDEBAR-LOCK-002 | chromium-local-mv3 | PASS | SIDEBAR-LOCK-002 en native opener expands markerless collapsed content rather than trusting forced width |
| SIDEBAR-LOCK-003 | chromium-local-mv3 | PASS | SIDEBAR-LOCK-003 native Japanese close is disabled for pointer and key dispatch in split and restored in main |
| SIDEBAR-LOCK-004 | chromium-local-mv3 | PASS | SIDEBAR-LOCK-004 role-button close rejects real Enter and Space while similarly labelled settings stays usable |
| SIDEBAR-LOCK-005 | chromium-local-mv3 | PASS | SIDEBAR-LOCK-005 reused labelled control and replacement restore correctly without changing initially disabled controls |
| VISUAL-ja-1280 | chromium-local-mv3 | PASS | VISUAL-ja-1280 header geometry, native actions and keyboard cancellation remain usable |
| VISUAL-en-800 | chromium-local-mv3 | PASS | VISUAL-en-800 header geometry, native actions and keyboard cancellation remain usable |
| LIVE-NATIVE | live-chatgpt | NOT_RUN | 拡張なしを基準に、無効・分割有効で検索の開閉、キーボード、結果選択、空結果、プロフィール、プロジェクト、元画面への復帰を確認。ダイアログの視認・クリック・フォーカスを確認。 |
| LIVE-SENT | live-chatgpt | NOT_RUN | アプリモードで架空文を投稿直後に閉じ、専用Chromeの完全終了・同一プロファイル起動を2回。投稿済み文が入力欄に戻らない。 |
| LIVE-UNSENT | live-chatgpt | NOT_RUN | 未送信の架空文を入力して閉じる。完全終了・起動2回後も取得可能で、自動送信されない。 |
| LIVE-AMBIGUOUS | live-chatgpt | NOT_RUN | 送信成否不明の状態を作り、手動回収を確認。起動2回・復元反復で候補数が増えない。再現できなければNOT_RUN。 |
| LIVE-OLD-GROUP | live-chatgpt | NOT_RUN | 旧版で同文の別列を含むグループ保存→一方のみ送信→旧グループを復元。2回の完全終了・起動・再復元で投稿済み文の再挿入なし、未送信保持、候補の増殖なし。 |
| LIVE-UPGRADE | live-chatgpt | NOT_RUN | 旧版データを同じ専用プロファイル・拡張ID・読込先で候補へ更新し、グループ・入力の保持と権限・版を確認。 |
| LIVE-PANES | live-chatgpt | NOT_RUN | 列追加・移動・折りたたみ・閉じる/Undo・分離/再統合・幅変更を試験用データで確認。入力・添付を破壊しない。 |
| LIVE-IDENTITY | live-chatgpt | NOT_RUN | 試験用プロジェクト内の新規チャット、タイトル変更、ネイティブ分岐、URL確定前後、同一会話の重複防止を確認。 |
| LIVE-DOTS | live-chatgpt | NOT_RUN | 専用アカウントの実Dots入口をクリックしDotsの独立列、表示内容、重複防止、元チャット保持を確認。入口以外の個別dot操作は別途。 |
| LIVE-BRANCH | live-chatgpt | NOT_RUN | 合成会話の指定メッセージから本体メニューで分岐。サイト側の子会話ID・元会話ID・履歴範囲・元入力保持を照合。元会話コピーや準備列だけを成功としない。 |
| LIVE-TITLE | live-chatgpt | NOT_RUN | 保存済みの試験会話の列タイトルを変更。本体履歴と再表示後の名前、正しい会話ID、別会話不変、入力保持を確認。 |
| LIVE-PROJECT-HOME | live-chatgpt | NOT_RUN | 試験プロジェクト2つを左ペインから往復。ホームのID・見出し・資材を照合。元画面切替、折りたたみ、再起動後も表示を確認。 |
| LIVE-CONVERSATION-MENU | live-chatgpt | NOT_RUN | 通常・プロジェクト会話で列の3点メニューを開き、対象会話のメニューと操作可能性を確認。取消後も未送信入力を保持。 |
| BROWSER-EVIDENCE | static | PASS | Per-context trace, screenshot, runtime identity and artifact integrity |
| MUTATION-GATE | node-synthetic | PASS | Owner, deduplication and failed-save mutations detected by assertions |
| MEM-INSTRUMENTATION | windows-process-counters | PASS | Read-only test-process memory samples were recorded |
