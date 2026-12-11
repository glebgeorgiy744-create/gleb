# Gleb status — revision 1.7.0

This snapshot records prior dispositions and evidence. Use the root TASK and STATUS for current scope and state.

## Standard development Compose startup — 2026-12-11

Default Compose discovery selects gleb-storage, PostgreSQL editing and the existing external development volume. Initialization and Flyway remain explicit operations. Historical smoke and diagnostic runners keep explicit Compose files. The app has a bounded on-failure restart policy.

Compose config checks verified standard discovery, the explicit bootstrap path and isolated diagnostic selection. On the existing synthetic restored fixture at loopback port 41741, the five short Compose commands completed successfully. Storage returned HTTP 200 and a synthetic contact edit survived both restart and stop/start. The fixture was stopped afterward. Both acceptance container states and volume bindings matched their preflight values. Owner retest remained ready on port 41738, so standard development startup on that port remains deferred until the port is available. Feature development remains paused.

## Final Docker maintenance and reinstall readiness — 2026-12-11

After explicit owner authorization, the SHA-256-pinned allowlist matched current resource identities, labels, references and saved evidence. Removed exactly 116 volumes, five stopped containers, four networks and two image tags. Volume usage dropped from 10.11 GB to 2.055 GB immediately after cleanup. The first acceptance environment remained stopped. The retest stayed healthy on port 41738 and both acceptance volume bindings were preserved.

An isolated synthetic drill on loopback port 41741 archived a stopped PostgreSQL 18.7 source and restored it into an empty named target using the matching synthetic credential set. HTTP readiness returned 200 on source and target. The target preserved the exact BYTEA fixture, nine RLS policies and the app role without BYPASSRLS. Readiness and fixture bytes survived target stop and restart. Archive SHA-256: 141251189f541c16c23da751346217b22b113af00441106fcec173dae180d5bc. The finished D-052 transcript hash matched its ledger. Live cleanup refused the source volume because the retained backup helper still referenced it. With only that reference excluded in a dry run, the guard calculated six removal operations. The drill made no actual removals outside the approved historical allowlist. It is not a full acceptance-suite or real-data restore.

The local volume classification is .tmp/docker-reinstall-volume-classification-2026-12-11.csv with SHA-256 cb6316d24a70e0b28854c1d6ddcbeb3598a13c6b15f126b94bbd9495005c6c98. All 37 volumes are classified: two acceptance, three investigation, five historical reference, 23 unresolved, two reproducible validation and two empty helper mounts. Docker reports 2.17 GB of volume use after the drill. The stopped validation projects and helpers are retained outside the cleanup authorization. The drill archive and evidence are local under .tmp/reinstall-live-41741.

See docs/operations/WINDOWS-RECOVERY.md for the portable backup set and restore procedure. Owner-side backups and the retest browser profile location still need verification before reinstall. Feature development remains paused.

## Maintenance closure and startup preparation — 2026-12-11

Batch C was reconciled against fresh volume labels and reference counts and explicit project-scoped successful exit markers. The local .tmp/docker-batch-c-reconciled-2026-12-11 directory contains 75 deletion-ready volumes (6.128 GB), 59 retained or unknown volumes (3.026 GB), and verified copies of the supporting transcripts. No Batch C volume was deleted.

D-052 runners now persist subprocess output and assertion milestones. They flush the result transcript and record its SHA-256 before cleanup. Previously journalled runs without verified transcripts remain retained. Isolated tests cover missing, interrupted, incomplete and altered evidence, active/shared resources and bounded retention. The full live suite was prepared separately for port 41741. It has not been run as part of this closure. Retest still returned HTTP 200 and storage available on 41738; the first acceptance environment remained stopped. The development startup procedure is in docs/operations/COMPOSE.md.

## Docker maintenance — 2026-12-11

Batch A removed 78 fingerprint-matched unused diagnostic app tags. Images decreased from 123 to 45 and image size from 3.219 GB to 3.216 GB. Batch B removed only gleb-006-p2c4ep after checking its preserved exit-0 log and matching Compose snapshot. Seven listed environments were retained pending sufficient project-specific evidence. Docker ended with 44 images, 23 containers and 149 volumes. Volume usage fell from 10.16 GB to 10.11 GB. Both acceptance volume bindings and container states matched their pre-batch metadata. Retest readiness returned HTTP 200 with storage available.

Batch C candidate inventory: .tmp/docker-batch-c-candidates-2026-12-11.csv, SHA-256 752d233a61646cc4cb8739fd62ad61f8a060c00ea19aa99c7934858b33301939. It records 134 unreferenced labelled candidate volumes and their observed sizes. No Batch C volume was removed.

D-052 retention applies to new PostgreSQL diagnostic runs and runs when a diagnostic starts or finishes. Evidence ledgers are kept in .tmp/synthetic-retention. A matching .keep file in the runner ledger directory pins an investigation. Active or ambiguous resources are retained. The isolated fixture tests cover removal order, shared-resource refusal, acceptance exclusions and failure/interruption retention. The live diagnostic suites remain deferred while owner retest occupies the loopback port. Feature development remains paused.

## Workspace consolidation — 2026-12-11

Feature development remains paused. The app directory is the sole active worktree on work/006. All 97 tracked files matched the checkpoint before this status update, including the original Legacy HTML. The verified recovery package and retained stash f896cf395b629793c93aa7821fe0fcd059105fdc preserve the pre-transition source. The stash matched the binary-capable patch and all 17 untracked file hashes. The historical SQLite diagnostics remain local.

The sibling review directory holds 21 verified ZIPs and 18 original checksum sidecars in stage folders. Its INDEX.md records hashes, previous locations and replay notes. Local credential directories and both acceptance environments remain in place. The retest browser profile path still needs confirmation before owner testing. Product acceptance, UI-005, R-004 and the 007–010 gates remain open.

## Recovery checkpoint — 2026-12-11

Feature development is paused. The owner authorized a local recovery snapshot, a checked work/006 checkpoint and a push of that working branch to the existing private origin. The package manifest and separate historical SQLite manifest were verified and all 48 allowlisted source files reconstructed byte-for-byte before this documentation update. Product acceptance remains pending. See D-051.

## Reconciled state — 2026-12-11

**Observed during consolidation.** Branch develop/v0.4 at 94cc52592656c1c5ca076bfadd39450254e73f22. Index empty. The worktree contains the uncommitted 006 implementation, owner UI corrections and three historical SQLite diagnostic files. The raw Legacy HTML blob is 942896ed516c10bbb2668b85d9533311659e6d4b. The isolated retest endpoint returned ready with storage available. This documentation pass adds only the eight consolidated Markdown files. No tests were rerun as part of this pass.

**Accepted decisions.** 005 is technically accepted and committed. The 005C runtime commit is `20a40ce`, 005D diagnostics `3877cdc`, 005E schema and migrations `1de5fb1`, and 005F/005G accepted baseline `94cc525`. Owner accepted 006 technically, lifted HOLD and closed F-11/F-13. Product acceptance is still pending. Commit authorization for 006 and approval for UI-005 implementation or 007 are pending.

**Latest product evidence.** The 006 owner corrections addressed UI-001–004 and UI-006. UI-005 partial-draft restoration remains reproducible on navigation, reload and a second tab. The proposed server contract is recorded in ARCHITECTURE. The focused owner correction archive SHA-256 is `f42308eaa95a795b0aaa03872999ae383a39f92cd31ac4a9d6a2a3eb024c488d`. The earlier targeted technical acceptance archive SHA-256 is `dfe3b24379e74927fff4b963f1d25856eb275494710221a08ea675ada7d27a42`. These identify different snapshots.

**Verification limits.** Technical acceptance combined independent patch and manifest inspection, eight controlled witnessless probes, management reconstruction and pinned developer tests. Independent reviewers did not repeat the complete native IndexedDB or live PostgreSQL suite. The latest owner correction suite passed typecheck, 60 unit, 12 HTTP and 13 focused browser tests, with 85 full browser passes and five expected Legacy failures. Ordinary visual tests passed, the R-007 canary failed as intended, and both live diagnostic commands passed. Earlier transient visual discrepancies and harness failures remain recorded below.

## Historical verification, handoffs and limitations

Run results below belong to their named snapshots. Old HOLD markers and restart instructions are historical.


## 006 owner acceptance corrections — 2026-12-11

Product acceptance remains pending. The owner-reported UI-001–006 findings and the [UI-005 server contract proposal](../acceptance/006-OWNER-ACCEPTANCE.md) are recorded. The original owner instance was inspected then stopped with its database and profile retained. UI-005 was reproduced on navigation, reload and a second tab. The precursor server draft remains visible under the accepted contract. UI-005 needs owner approval before changing that contract.

The UI-004 regression failed before correction (exit 1). The predecessor Chromium/PostgreSQL probes recorded 40 pixels of notification label overlap at 320 px and an overwrite on the second stale Save without confirmation. The first live probe reproduced UI-005 before its later settings-navigation step timed out. The separate second probe completed settings and contact-edit reproduction (exit 0).

Pinned final checks passed typecheck, 60 unit tests, 12 HTTP integration tests, 13 focused browser tests, eight visual checks, mandatory PostgreSQL and expanded live diagnostics (exit 0). Full regression exited 1 with 85 browser passes, including all five original Modular DEF assertions, and only the five historical Legacy failures. The R-007 canary exited 1 with its one intended failure. The first expanded diagnostic passed the new typing scenario but failed an older fixture count. Moving the extra contact after those assertions preserved the original assertions and the unchanged application passed the rerun.

The separate owner retest project `gleb-006-retest-e6bd94ad` is running on loopback port 41738. The live smoke check passed with zero contacts and verified manual inspection, the local photo warning and five layout scales at 320 px. Startup and checklist are in `.tmp/owner-retest-006/ACCEPTANCE.md`. The first owner acceptance database and browser profile are retained.

## 006 technical acceptance — 2026-12-11

The owner accepted 006 and lifted HOLD. F-11 and F-13 are closed. Independent review verified the 14 manifest payloads and passed eight modeled containment combinations. The reviewer lacked the intermediate source needed for exact full-snapshot replay and did not independently repeat native IndexedDB or PostgreSQL execution. Management reported exact reconstruction and 71 unit and HTTP passes on Node 22.16.0.

Before adding these acceptance records, all 96 working-tree source hashes matched the accepted manifest using its line-ending normalization where applicable. HEAD was `94cc52592656c1c5ca076bfadd39450254e73f22` with an empty index. The pinned evidence includes 59 unit and 12 HTTP integration passes, 82 browser passes including all Modular DEF assertions, five expected historical Legacy failures, eight visual passes, the intended R-007 failure, and both live PostgreSQL checks passing. The 006 commit awaits owner authorization.

The local synthetic owner instance uses Compose project `gleb-006-owner-861a969f` and loopback port 41738. Flyway applied migrations 1–3, storage readiness returned HTTP 200, and an isolated Chromium smoke check loaded the app with zero contacts. Startup and manual checks are in `.tmp/owner-acceptance-006/ACCEPTANCE.md`. The 41-path commit list is in `.tmp/006-commit-files.txt`.

## 006 witnessless draft containment — 2026-12-11

HOLD pending acceptance. Management verified the two preceding containment scenarios and reported 71 ordinary unit and HTTP passes on Node 22.16.0. The remaining witnessless F-13 regression reproduced automatic PATCH dispatch before correction (exit 1). The final test verifies zero automatic dispatch, blocked retry of pre-existing pending work, independently entered input after reopening, and separate export of held data and the reappearing source. No original draft identity is inferred.

The pinned Node 26.15.0 run passed typecheck, 59 unit and 12 HTTP integration tests, and 27 focused Chromium tests. Authorized synthetic network cleanup retained all 136 named volumes. 006 remains uncommitted. 007 remains gated, including R-004 before real-data migration.

Full regression exited 1 with 82 browser passes, including all five original Modular DEF assertions, and only the five historical Legacy failures. Ordinary visual parity exited 0 with eight passes. The R-007 canary exited 1 with its one intended failure. Mandatory PostgreSQL and expanded live Chromium diagnostics each exited 0.

## 006 logical draft-version containment — 2026-12-11

HOLD pending acceptance. F-13 quarantine follows the recorded owner, contact and stamp even when a newer draft occupies the active slot. Pending derived mutations are quarantined in the same transaction, excluding them from ordinary draft synchronization. Confirmed receipts and recovery material are retained. The importer leaves witnessless versions unresolved without inferring an identity from active input.

The F-11 predecessor probes failed in both reviewer orderings on v2 and v3 (exit 1). The pinned final source passed the four cases and the witnessless-marker test. Typecheck, 59 unit tests, 12 HTTP integration tests and 27 focused Chromium tests passed. Keep 006 uncommitted and 007 gated, with R-004 mandatory before real-data migration.

Full regression exited 1 with 82 browser passes, including all five original Modular DEF assertions, and only the five historical Legacy failures. Ordinary visual parity exited 0 with eight passes. The R-007 canary exited 1 with its one intended failure. Mandatory PostgreSQL and expanded live Chromium diagnostics each exited 0. Authorized synthetic network cleanup retained all 131 named volumes.

The first full run also encountered the previously observed conversation visual discrepancy. The ordinary visual run passed with unchanged tolerances.

## 006 final imported-draft containment — 2026-12-11

HOLD pending focused acceptance. The owner accepted F-12 and the F-13 preference provenance correction. The remaining F-13 draft change quarantines the affected logical version and preserves original material and confirmed receipts. The durable claim rejects operations derived from that version. A fresh independent draft persists in the active slot. The F-11 regression failed for both v2 and v3 on the predecessor (exit 1) and passed on the final source.

Node 26.15.0 typecheck, 56 unit tests, 12 HTTP integration tests and 27 focused Chromium tests passed. The pinned evidence is supplied with the focused patch. Previously authorized synthetic network cleanup retained all 126 existing named volumes. Keep 006 uncommitted and 007 gated, with R-004 mandatory before real-data migration.

Full regression exited 1 with 82 browser passes, including all five Modular DEF assertions, and only the five historical Legacy failures. Ordinary visual parity exited 0 with eight passes. The R-007 canary exited 1 with its one intended failure. Mandatory PostgreSQL and expanded live Chromium diagnostics each exited 0 on the pinned environment.

The first canary run also failed the conversation visual assertion (5 pixels at a limit of 2). The unchanged rerun produced only the intended failure.

## 006 product scope and final corrections — 2026-12-11

HOLD pending focused independent review. The [approved product scope](../technical/006-COORDINATION-DESIGN.md#approved-product-scope) preserves ordinary recovery and requires controlled handling of ambiguous experimental records. F-12 journal rereading is available even when a missed notification leaves the cache apparently current. F-13 checks inherited provenance before dispatch. F-11 covers the derived replacement and a subsequent independent intention. See [traceability](006-REVIEW-CORRECTIONS.md#product-scope-and-final-corrections).

| Verification | Exit | Observed result |
|---|---:|---|
| Predecessor provenance probe / supplied F-13 probe | 1 / 0 | New derived-dispatch regression failed on the predecessor. Supplied reappearing-source probe dispatched zero requests on the final source. |
| Typecheck, unit, HTTP integration | 0 each | Node 26.15.0, 54 unit and 12 HTTP integration passes. |
| Focused Chromium | 0 | 27 passed. |
| Full regression | 1 | 82 browser passes, including all five original Modular DEF assertions. Only the five historical Legacy assertions failed. |
| Visual parity / R-007 canary | 0 / 1 | Eight passed normally. The canary produced its one intentional failure. |
| Mandatory PostgreSQL / expanded live Chromium | 0 / 0 | Both passed on the pinned PostgreSQL 18.7 and Flyway Community 13.14.0 environment. |

Docker Desktop was initially stopped. The installed per-user application was launched for acceptance and the authorized synthetic network cleanup retained all 121 existing volumes. Physical storage loss and browser eviction remain untested. F-10/R-004 precedes real-data migration. 006 remains uncommitted and 007 remains gated.

## 006 durable ordering and migration eligibility — 2026-12-11

HOLD remains pending focused acceptance. The owner accepted F-05. The [traceability record](006-REVIEW-CORRECTIONS.md#durable-ordering-and-migration-eligibility) covers F-11, F-12 and F-13. HEAD remains `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`, index empty. Legacy remains raw blob `942896ed516c10bbb2668b85d9533311659e6d4b`. The shared durable completion rule, accepted backend and SQL migrations are preserved.

| Verification | Exit | Observed pinned-runtime result |
|---|---:|---|
| Root-cause predecessor replay | 1 each | Four focused unit failures and five browser failures reproduced. |
| Supplied F-13 reproduction | 1 before, 0 after | One stale PUT and server value `dark` became zero PUTs, server value `light` and quarantined recovery. |
| Typecheck, unit and HTTP integration | 0 each | Typecheck passed, followed by 53 unit and 12 integration passes on Node 26.15.0. |
| Targeted Chromium | 0 | 27 passed, including durable journal reread and four v2/v3 browser reopen cases. |
| Full regression | 1 | 82 browser passes including all five original Modular DEF assertions. Only the five historical Legacy assertions failed. Total 147 passes. |
| Visual parity | 0 | Eight passed at unchanged tolerances. |
| R-007 canary | 1 | Seven passed. The deliberately injected late console error caused the single failure. |
| Mandatory `npm.cmd run test:postgres` | 0 | All synthetic 005C–005F acceptance stages passed on PostgreSQL 18.7 and Flyway Community 13.14.0. |
| Expanded `node tests/diagnostics/run-postgres-006.mjs` | 0 | Live Chromium and PostgreSQL passed, including original POST/PATCH identities, competing drafts and traversal of all 1,003 initial records during appends. |

The supplied ZIP SHA-256 is `71d8f1d52224e9c0045ce698a66e0404659583bc4d229a430151f73c43f1f15e`. Its inspected synthetic script and command output accompany the review package. The tests use native IndexedDB and synthetic faults. Physical storage loss and browser eviction remain untested. F-10/R-004 remains mandatory before real-data migration. 006 remains uncommitted and 007 remains gated.

## 006 root-cause correction — 2026-12-11

HOLD remains pending focused acceptance. The [responsibility audit and traceability](006-REVIEW-CORRECTIONS.md#root-cause-correction) covers all coordinator post-commit effects, field outcomes, authoritative draft observation and the import activation barrier. A recoverable local snapshot verified 43 working-tree paths byte for byte before editing. The predecessor ZIP SHA-256 is `7edd5df735e562c8978a0d8dc7b7a302066469601a4f0c433134e8fe7c06c5df`. HEAD remains `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`, with no staged changes and no changes to Legacy or the SQL migrations.

| Verification | Exit | Observed pinned-runtime result |
|---|---:|---|
| Predecessor fault probes | 1 each | Nine unit failures with one fault-free control pass. Both native IndexedDB batch activation checks failed on the predecessor. |
| Typecheck, unit and HTTP integration | 0 each | Typecheck passed, followed by 49 unit and 12 integration passes on Node 26.15.0. |
| Targeted Chromium | 0 | 22 passed, including both source orders and aborted final activation followed by a restart. |
| Full regression | 1 | 77 browser passes including all five original Modular DEF assertions. Only the five historical Legacy assertions failed. Total 138 passes. |
| Visual parity | 0 | Eight passed at unchanged tolerances. |
| R-007 canary | 1 | Seven passed. The deliberately injected late console error caused the single failure. |
| Mandatory `npm.cmd run test:postgres` | 0 | All synthetic 005C–005F acceptance stages passed on PostgreSQL 18.7 and Flyway Community 13.14.0. |
| Expanded `node tests/diagnostics/run-postgres-006.mjs` | 0 | Live Chromium and PostgreSQL passed, including original POST/PATCH identity, competing drafts and traversal of all 1,003 initial records during appends. Bounded synthetic p95 latency was 7.4 ms for reads, 11.3 ms for appends and 8.2 ms for replays. |

An initial targeted development run failed two cases because the synthetic legacy message included an unsupported fixture field. The corrected fixtures use valid legacy records and pass. The PostgreSQL preflight removed only previously authorized stopped synthetic containers and unused project networks, retaining all 106 named volumes present at that point. The tests use controlled failures and native browser transactions. Physical storage loss and browser eviction remain untested. F-10/R-004 remains mandatory before real-data migration. 006 remains uncommitted and 007 remains gated.

## 006 residual post-refactor corrections — 2026-12-11

HOLD pending focused independent acceptance. The owner accepted closure of F-03, F-04 and F-07. The corrections and reproducible test cases for F-05, F-06, F-11, F-12 and F-13 are in [residual finding traceability](006-REVIEW-CORRECTIONS.md#residual-post-refactor-corrections). The retained predecessor ZIP matches the independent SHA-256 `0c383f778b91707aaa0ef56839bf7e40b636836ac1b26022dd769ffc9c1dc743`. HEAD remains `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`, the index is empty, the migrations are unchanged and Legacy retains raw blob `942896ed516c10bbb2668b85d9533311659e6d4b`.

| Verification | Exit | Observed pinned-runtime result |
|---|---:|---|
| Predecessor reproductions | 1 each | Four unit probes and three initial Chromium probes failed before editing. The expanded run against the retained predecessor reproduced eight Chromium failures. |
| Typecheck, unit and HTTP integration | 0 each | Node 26.15.0. Typecheck passed, followed by 39 unit and 12 integration passes. |
| Targeted Chromium | 0 | 20 passed, including native IndexedDB import staging, changed source, lost quiescence, old unresolved marker and restart after retirement, plus visible composer and preference outcomes. |
| Full regression | 1 | 75 browser passes, including all five original Modular DEF assertions. Only the five historical Legacy assertions failed. Total 126 passes. |
| Visual parity | 0 | Eight passed at unchanged tolerances. |
| R-007 canary | 1 | Seven passed. The deliberately injected late console error caused the single failure. |
| Expanded `node tests/diagnostics/run-postgres-006.mjs` | 0 | PostgreSQL 18.7 and Flyway Community 13.14.0. Verified live cross-tab writes, drafts, original POST/PATCH identities and exact traversal of all 1,003 initial records during appends. This run measured p95 8.5 ms for reads, 15.1 ms for appends and 8.2 ms for replays in the bounded synthetic sample. |
| Mandatory `npm.cmd run test:postgres` | 0 | Synthetic 005C–005F acceptance passed on the final source, including storage privilege/startup recovery and two-account isolation. |

An initial typecheck caught an implicit `any` in the new browser assertion. The corrected test passed typecheck in the final suite. Two PostgreSQL acceptance attempts stopped at 005E and 005F because Docker's address pool was exhausted. Authorized cleanup removed only stopped synthetic containers and unused project networks. The first cleanup retained all 93 existing named volumes. The second cleanup retained all 102 volumes, including synthetic volumes created by the intervening runs.

The browser fault cases use native IndexedDB with controlled transport or injected storage-boundary failures. Physical storage loss and browser eviction remain untested. Keep the existing server-draft ownership boundary and the F-10/R-004 pre-migration gate. No 006 commit or work on 007.

## 006 post-refactor corrections — 2026-12-11

HOLD pending focused independent implementation review. The predecessor ZIP digest matches the independent review at `9dc04f535c5bb1721cf9277965a61f03fd7708779afae235ac515c6777bf1619`. See [F-03–F-07 and F-11–F-13 traceability](006-REVIEW-CORRECTIONS.md#post-refactor-corrections). The IndexedDB architecture, accepted backend implementation, migrations, dependency manifests, original DEF assertions and visual tolerances are preserved. Legacy remains blob `942896ed516c10bbb2668b85d9533311659e6d4b`.

| Verification | Exit | Observed pinned-runtime result |
|---|---:|---|
| Typecheck, unit and HTTP integration | 0 each | Node 26.15.0. 35 unit and 12 HTTP tests passed. |
| Full regression | 1 | 67 browser checks passed, including all five original Modular DEF assertions and the current IndexedDB and coordination cases. Only the five historical Legacy assertions failed. Total 114 passes. |
| Ordinary visual parity | 0 | Eight passed at the original tolerances. |
| R-007 canary | 1 | Seven passed. The intended late console error caused the one failure. |
| Mandatory `npm.cmd run test:postgres` | 0 | All stages passed on PostgreSQL 18.7 and Flyway Community 13.14.0. |
| Expanded `node tests/diagnostics/run-postgres-006.mjs` | 0 | Passed with recovered creation and later edits using the same UUID, original-effect POST/PATCH retries, same-text server draft preservation, and exact traversal of all 1,003 initial records during concurrent appends. |

Predecessor runs failed on the reproduced unit, browser and migration assertions. The late-history probe held receipt application while releasing a newer list summary. Its first harness attempt used the Legacy port and was corrected before the predecessor comparison. Real IndexedDB tests use controlled responses or fault injection for quota and malformed records. Physical storage failure and browser eviction remain untested. The independently reviewed predecessor used Node 22.16.0 and could not run its browser or PostgreSQL suites. Current pinned results are developer verification pending re-review.

The server draft policy remains conservative because the accepted API cannot prove cross-client logical ownership. R-004 remains mandatory before importing real data, and 007 remains gated. The working tree is uncommitted on `develop/v0.4`.

## 006 approved IndexedDB refactor verification — 2026-12-11

HOLD pending independent implementation review. The [approved design](../technical/006-COORDINATION-DESIGN.md) was recorded before implementation. The application uses native IndexedDB for recovery intentions, exact draft versions, receipts and metadata. Production editing requires ready PostgreSQL and available recovery storage. Editable compatibility is enabled only by the synthetic test server. The accepted backend storage implementation and migrations are unchanged from the second-cycle snapshot. Legacy retains blob `942896ed516c10bbb2668b85d9533311659e6d4b`.

| Verification | Exit | Observed pinned-runtime result |
|---|---:|---|
| Typecheck, unit and HTTP integration | 0 each | Node 26.15.0. 26 unit and 12 HTTP tests passed. |
| Full regression | 1 | 60 browser passes, including all five original Modular DEF assertions. Only historical Legacy DEF-001–005 failed. Total 98 passes. |
| Real IndexedDB and targeted coordination specs | 0 | Ten passed, including aborted enqueue and receipt, blocked upgrade, interrupted import, preference capture and synthetic compatibility recovery across the local write boundary. |
| Ordinary visual parity | 0 | Eight passed at the original tolerances. |
| R-007 canary | 1 | Seven passed. The intended late console error caused the one failure. |
| Mandatory `npm.cmd run test:postgres` | 0 | All stages passed on PostgreSQL 18.7 and Flyway Community 13.14.0. |
| Expanded `node tests/diagnostics/run-postgres-006.mjs` | 0 | Replayed original POST/PATCH identities, preserved a newer confirmed revision and a same-text server draft, recovered a committed contact creation then edited the same UUID, and traversed all 1,003 initial records during concurrent appends. |

Earlier live attempts exited 1 while the fixture waited on both conflicting draft requests behind a shared resource lock, then while a draft conflict notification remained attached to a replaced composer. The fixture now gates the first request before observing the second, and conflict feedback follows the active chat. An earlier full regression exposed a compatibility fixture that captured its baseline before asynchronous navigation had persisted. The fixture now waits for that write and retains the original assertion on the entire snapshot.

The IndexedDB abort tests use real browser transactions with controlled transport or fault injection. They do not simulate browser eviction or physical power loss. Preference adversarial interleavings use controlled responses. Acknowledgment preserves server drafts because the accepted API cannot establish cross-client ownership from a text hash. Track server draft versioning before multi-device deployment. R-004 remains mandatory before importing real data. No commit was created, and 007 remains gated.

## 006 second correction cycle — 2026-12-11

HOLD pending independent re-review. The reviewed predecessor ZIP digest matches `d601d179e1a77809a6b5d482539243dbbf3e50f4119ea1074d5cb8a2aea1ddd3`. Both accepted-backend and Legacy provenance remain anchored at `94cc52592656c1c5ca076bfadd39450254e73f22`. See [F-01–12 traceability](006-REVIEW-CORRECTIONS.md#second-correction-cycle).

Before the corresponding fixes, the local predecessor unit run exited 1 on shared compatibility draft input, draft version loss, preference validation rejection and acknowledgment mismatch. Controlled predecessor browser probes exited 1 with three reproduced failures, covering stale visible history, the empty initial-page gap and the nondurable profile reversal. A separate predecessor probe observed identical-send deduplication, rejection of a different independent send and a new ID created from a stale recovery payload. The independent re-review supplies additional controlled probes and its runtime limits.

| Verification | Exit | Observed pinned-runtime result |
|---|---:|---|
| Typecheck, unit and HTTP integration | 0 each | Node 26.15.0. 25 unit and 12 HTTP tests passed. |
| Full regression | 1 | 55 browser checks passed, including all five original Modular DEF assertions. Only five historical Legacy assertions failed. Total 92 passes. |
| Targeted Modular coordination | 0 | All five controlled browser scenarios passed on the final source. |
| Ordinary visual parity | 0 | Eight passed with the original tolerances. |
| R-007 late-error canary | 1 | Seven passed and the intended synthetic late-error assertion failed. |
| Mandatory `npm.cmd run test:postgres` | 0 | All stages passed on the isolated retry. The preceding run exited 1 on the unchanged idle-header timing assertion. |
| Expanded 006 PostgreSQL browser diagnostic | 0 | PostgreSQL 18.7 and Flyway Community 13.14.0. Four gated identical/different browser sends committed with four distinct operation IDs, and explicit recovery preserved the earlier operation identity and subsequent editor input. The test traversed 1,003 initial messages exactly once during concurrent appends. |

Earlier live attempts exited 1 on a locator that assumed identical text occurred once, a failure notification lost during background rendering, and exhausted Docker address pools. The locator now permits identical visible results and the SQL assertions verify both writes. Failure feedback follows the active conversation. Cleanup removed stopped synthetic containers and unused networks under existing authority, retaining all 65 volumes. Earlier visual reruns captured the chat entry animation during a redundant render. The corrected navigation reconciles changed snapshots and skips unchanged re-renders. Visual assertions stayed intact.

The preference interleavings and malformed acknowledgments use controlled responses. After changing cross-tab compatibility draft cleanup to a version-specific acknowledgment, typecheck, unit, HTTP and the five targeted browser checks were repeated. The live restart probe resets tab session state in the retained browser profile. This does not exercise deleting site data or a different origin. R-004 remains mandatory before real-data migration, and 007 remains gated on 006 acceptance.

## 006 correction cycle — 2026-12-11

HOLD pending focused independent re-review. F-01–12 are registered in [006-REVIEW-CORRECTIONS.md](006-REVIEW-CORRECTIONS.md). The predecessor ZIP digest matches the independent review. The branch remains at the accepted 005 baseline, Legacy HTML retains blob `942896ed516c10bbb2668b85d9533311659e6d4b`, and the 006 changes remain uncommitted.

| Command or suite | Exit | Observed result |
|---|---:|---|
| `npm.cmd run typecheck` | 0 | Node 26.15.0. |
| `npm.cmd run test:unit` and `npm.cmd run test:integration` | 0 each | 17 unit and 12 HTTP tests passed. |
| `npm.cmd run test:all` | 1 | 53 browser checks passed, including all five original Modular DEF assertions. Only historical Legacy DEF-001–005 failed. Combined with unit and HTTP, 82 checks passed. |
| Focused Modular app, storage and coordination specs | 0 | 17 passed after the contact editor was updated to preserve unchanged strings through form normalization. |
| Modular visual parity with `GLEB_R007_CANARY=1` | 1 | Seven passed and one failed as intended on the synthetic late console error. |
| Ordinary Modular visual parity | 0 | Eight passed. |
| `npm.cmd run test:postgres` | 0 | Mandatory 005C–005F acceptance passed against PostgreSQL 18.7 and Flyway Community 13.14.0. |
| `node tests/diagnostics/run-postgres-006.mjs` | 0 | Overlapping sends, exact POST/PATCH recovery, immediate and competing drafts, revision conflict and exact cursor traversals passed. The concurrent workload traversed all 1,003 initial messages and separately checked the seven boundary sizes. Page reads, same-contact appends and replays measured p95 at 9.2, 10.3 and 7.1 ms in this synthetic run. |

Earlier browser attempts exited 1. They exposed a contact-list binding collision, contact editor scope error, immediate reload races and scale control ordering. The compatibility send journal now covers reload during a queued write. The photo regression waits for editor confirmation and retains the original reload assertion. The first expanded PostgreSQL browser attempt exited 1 after the test edited a draft before its initial read confirmed the baseline. The regression now waits for that baseline in the ordinary edit path and tests immediate typing separately. A mandatory PostgreSQL retry exited 1 on Docker subnet exhaustion. Only stopped synthetic containers and unused networks were removed under existing authorization, with all 52 volumes present before and after that cleanup.

The uncertainty and stale-response probes use controlled requests. The live retry run resets the tab session to exercise recovery from origin-local storage. It does not simulate clearing site data or switching browser profiles. The preference response-loss and reversal checks use injected responses. R-004 photo persistence and validation remain a 007 pre-migration gate. Independent acceptance, import-scale workloads, operational recovery and release obligations remain at their assigned gates.

## 006 implementation verification — 2026-12-11

The accepted 005F/005G baseline is local commit `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`. The 006 changes remain in the working tree for acceptance. The original Legacy HTML still hashes to Git blob `942896ed516c10bbb2668b85d9533311659e6d4b`.

| Check | Exit | Observed result |
| --- | ---: | --- |
| `npm run typecheck` | 0 | TypeScript passed on Node 26.15.0. |
| `npm run test:all` | 1 | 10 unit, 11 HTTP and 50 browser tests passed, including all eight visual checks and the five existing Modular DEF tests. The only failures were historical Legacy DEF-001–005. Output retained in `.tmp/006-regression-final-2.log`. |
| `node tests/diagnostics/run-postgres-006.mjs` | 0 | Playwright and PostgreSQL 18.7 verified cross-tab appends, independent drafts across reload and a fresh browser context, shared profile text, explicit revision-conflict recovery and original-operation POST/PATCH retries after response loss. Output retained in `.tmp/006-postgres-browser-pass.log`. |

For GREV-006 the persistent frontend uses 50-message pages and indexed contact previews. With 1,000 messages of 800 UTF-16 units, 30 reads, 20 same-contact appends and 20 replays measured p95 latencies of 14.1, 11.6 and 6.9 ms respectively. This is a local synthetic sample. Import-scale verification remains in 007. Photo storage and decoding constraints remain open under R-004 in 006/007. Existing recovery and R-008 gates remain in 008 and 009.

## Baseline and handoff

- Stages 001–004 are accepted. The last application commit is `eaae6d674ca832cf99b7bdc3eac904fafd9def33`. At 005C entry, develop/v0.4 was at documentation commit 33da6173931972a7d6487aa826561d1644b89e57. `main` and `v0.3` point to `9ae092e0b0c25d0eb44738a56b9039cd06a52d14`. `v0.2` is unchanged. The original HTML SHA-256 is `986e00e238f4080ced27c00879d4d3c1834e8dd1eaa03af19a821bbc782171e0`.
- The three untracked SQLite diagnostics are retained as 005A evidence. SQLite was superseded before production storage implementation. Frontend still uses localStorage.
- The owner accepted 005B and authorized documentation reconciliation only. The six-file revision 1.4.0 documentation archive was validated and imported. Archive SHA-256: `d083ccd56c943cbe962f5302de334aad44f696f7dbe67919c76cf95400018d69`.

## Observed 005B evidence

| Area | Observation |
|---|---|
| Host | Windows 11 Pro x64 26H2 build 26300.9974, Ryzen 5 5600H, 12 logical cores, 15.35 GiB RAM visible and 236.8 GiB workspace-volume free space at inspection. Windows firmware virtualization flag was true and SLAT flag false. CIM/systeminfo access was denied, so host SLAT and hypervisor readiness remain unconfirmed. |
| Linux containers | `wsl.exe` present. WSL version/status/list returned exit codes 1/50/1 with an installation-required message. No distro was reported. Docker CLI, Desktop, Compose, services and engine pipes were not found in the checked scope. Daemon access and container execution remain unverified. |
| PostgreSQL and Flyway | No executable or installation was found in the checked locations. PostgreSQL 18 and Node 26 official Linux image families and Flyway's documented PostgreSQL 18 support were identified. Exact tags, digests, Flyway Community compatibility, `pg` with Node 26, and reversible UTF-16LE `BYTEA` round trips require isolated tests. |
| Runtime and ports | Node.js 26.15.0, npm 11.21.3, TypeScript 7.0.2, `@types/node` 26.6.11 and `@playwright/test` 1.65.2. `pg` and `@types/pg` are absent from installed project dependencies. No TCP listener was observed on 41738–41740, 5432–5433 or 2375–2376 at inspection. |
| Codex | VS Code 1.149.1, extension 26.1204.51411, bundled CLI 0.176.0-alpha.10. Local help exposes review, sessions, worktrees, sandbox and approval options. Feature listing exited 1 because CODEX_HOME could not be resolved. Runtime review/delegation and IDE instruction injection were not exercised. |

## Blocker and next action

Historical 005B handoff. The owner has since approved the unified 005C plan. Verify the pinned stack with synthetic data before storage implementation. See [DECISIONS.md](../DECISIONS.md) for the debt registers and [TESTING.md](../TESTING.md) for verification and independent review gates. A fresh, authorized read-only review session can replace routine archive handoffs once local access and data-handling permission are verified. Final acceptance remains human-gated.

## Local workspace relocation

- The owner accepted the hygiene audit and authorized a local copy. The initial working copy was %USERPROFILE%\Projects\gleb and the two review ZIPs were copied to %USERPROFILE%\Projects\gleb-review.
- SHA-256 matched for all 1,073 repository files and both review ZIPs before the coordination update. HEAD, branches, tags, reachable and reflog history, and tracked and untracked working-tree status matched. Git fsck --full exited 0 and reported two dangling trees. Only TASK.md and STATUS.md were updated in the copy after verification.
- Keep the original OneDrive repository and gleb-messenger-prototype.html in place until legacy data migration is verified. Playwright artifact cleanup is pending maintenance in [TASK.md](TASK-HISTORY.md).

## Final workspace

- The verified working repository is C:\Projects\Gleb\app and the two review ZIPs are in C:\Projects\Gleb\review. Open the app folder with File → Open Folder in VS Code.
- Before updating TASK.md and STATUS.md in the final copy, SHA-256 matched for all 1,073 repository files and both ZIPs. Git HEAD, refs, reflog history and working-tree status matched. Git fsck --full exited 0.
- Retain both previous copies until separate cleanup approval. Keep the original v0.3 HTML at its existing OneDrive path until legacy data migration is verified. 005C still awaits authorization.

## Local revision 1.5.0 synchronization

- Validated the six expected ZIP entries and read all payloads with `tar -xOf` (exit 0). Archive SHA-256: `aaecc71d83ccbc47fd9bce36b3065aa2ea8ca63754c9885961e53ea2023d373e`. Imported AGENTS.md and all five docs, with local status wording reconciled. The archive excludes TASK.md and STATUS.md. Existing coordination evidence was retained and the [005C plan](TASK-HISTORY.md#005c-environment-setup-plan) added.
- Verified repository root, HEAD and release refs. `git fsck --full` exited 0 with two previously observed dangling trees. The workspace prototype SHA-256 matched the baseline above. Before synchronization the tracked tree matched HEAD and the three diagnostic paths were untracked.
- The archive corroborates the newer documentation HEAD. Its later synthetic review and MXC results are reported evidence in TESTING §6.8. The 005B entry above records what was exercised during 005B. Effective reviewer isolation and automated workflow are still unverified.
- Revision 1.5.0 is present in the local working tree. 005C remains pending separate owner approval. No application or reviewer tests, installation, configuration, startup, cleanup, application change, commit or external synchronization was performed.

## 005C authorization and documentation baseline

- On 2026-12-10 the owner accepted AGENTS.md 1.6.0 and explicitly authorized initial WSL/Docker provisioning, pinned dependencies, project configuration, synthetic checks and local commits on develop/v0.4. The owner set the scope for 005D–005G separately in TASK.md.
- The six-entry archive Gleb-docs-1.6.0.zip extracted successfully. SHA-256: 65390d5bc1153c10e593abc800fc30ae2bba3952a0dda77785df5baf50bc2ed2. Reconciled the archive's pre-approval wording with the owner's decision and preserved local TASK/STATUS history.
- At entry the tracked tree matched 33da617, with the three historical SQLite paths untracked. The Legacy HTML SHA-256 matched the 005B baseline.

## 005C host and repository checks

- The Windows inventory check exited 0 outside the sandbox. Hypervisor detected, virtualization-based security running. Microsoft WSL x64 MSI SHA-256 and Authenticode verified, installer exit 0. Installed WSL 3.0.5.0 and kernel 6.18.58.1-1 confirmed by wsl --version (0). WSL status outside the sandbox showed default version 2 and a missing Virtual Machine Platform prerequisite. No distribution was registered.
- Docker Desktop 4.102.0 x64 installer verified (SHA-256 2316010b90643b9b762b57bb3b1711994a1b508478513d24cb63d6b24a9e2862, valid Docker signature).
- Registry checks verified Linux amd64 manifests for Node 26.15.0 (sha256:da84d761a68a1237f1305159c7230fb84b9b8f9c1ad14b59be8042c853902a40) and PostgreSQL 18.7 (sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3). Compose pins the corresponding image indexes.
- npm ci and npm ls exited 0. pg and @types/pg are both 8.23.1. Node 26.15.0 loaded the pg Client and Pool exports (0).
- Typecheck, unit (10), integration (11) and Modular end-to-end (18) each exited 0. Full suite exited 1 with 66 passes and the same ten DEF-001–005 failures across Modular and Legacy. A host-side wildcard-bind probe using Node HTTP confirmed health 200 and foreign Host 403 (0). This probe does not establish Docker port isolation.
- Elevated DISM enablement of VirtualMachinePlatform and Microsoft-Windows-Subsystem-Linux exited 3010. The host requires a reboot before WSL 2 runtime acceptance.
- Per-user Docker Desktop installer exited 0. Installed product 4.102.0.247973, Docker CLI 29.10.1 and Compose 5.8.1. docker compose config --quiet exited 0. docker version exited 1 because the daemon named pipe was absent before reboot. Docker startup, image pulls, Linux amd64 execution, role bootstrap, persistence and shutdown checks remain gated on the reboot. No 005C acceptance or 005D readiness claimed.

## 005C post-reboot runtime verification

- WSL reported docker-desktop running as version 2. Docker Engine 29.10.1 reported linux/amd64. Sandbox access to WSL and Docker was denied; approved host access succeeded.
- docker compose -p gleb-005c-runtime up --build --wait exited 0 with both services healthy. The pinned image pull and build ran Node 26.15.0 (UID 1000) and PostgreSQL 18.7.
- Runtime assertions exited 0. Only the app published a host port (127.0.0.1:41738). PostgreSQL used an internal network and had no published port. Neither service used privileged mode or a Docker socket mount. The health endpoint responded successfully and a foreign Host received HTTP 403.
- The admin and two non-admin roles were distinct. The migrator created and wrote a synthetic table under SET ROLE. The app authenticated over TCP with pg 8.23.1 and was denied schema DDL. The same one-connection pool cleared transaction-local account context on commit and rollback. A parameterized BYTEA probe round-tripped exact UTF-16LE, including NUL and unpaired surrogates.
- Both containers stopped with exit 0. A forced recreation reached healthy status and retained the synthetic marker in the named volume. The verification command exited 0 and stopped both services, retaining the disposable volume. Flyway Community 13.14.0 remains conditional; no migration tool was selected or tested in this run.
- Runtime infrastructure checks support starting 005D after owner acceptance. Application schema, live account isolation under RLS, and comprehensive PostgreSQL behavioral tests retain their existing gates. The pre-existing Legacy HTML edit and historical diagnostics were left untouched.

## 005D synthetic PostgreSQL diagnostics

- The owner reported technical acceptance of 005C by the development management chat and authorized 005D. Added the Node runner and PostgreSQL probe under tests/diagnostics. The final run on gleb-005d-872c1956 exited 0 using the pinned PostgreSQL 18.7 and Node 26.15.0 images with pg 8.23.1. The private network and unpublished database port were asserted. The database was stopped and all volumes retained.
- Atomicity and visibility checks passed. Failed statement plus rollback left no partial row. An explicit rollback left no visible row. Two concurrent sessions applied 40 increments without losing an update. Primary key, unique, foreign key, NOT NULL and CHECK violations returned the expected SQLSTATEs.
- PostgreSQL lock_timeout and statement_timeout were configured at 200 ms and both returned after 201 ms with SQLSTATE 55P03 and 57014 respectively. No timed-out update persisted. A reused pg backend under gleb_app isolated two synthetic accounts with RLS and cleared transaction-local context after commit, rollback and an SQL error followed by rollback.
- SIGKILL of the disposable database returned container exit 137. The active client observed connection loss and exited 0. Recovery retained acknowledged commits, discarded the open transaction, and preserved exact UTF-16LE BYTEA values, including NUL, lone surrogates, emoji, combining text and a long sample. The same assertions passed after clean stop and forced container recreation.
- The initial PowerShell runner was blocked by execution policy (1), so execution moved to Node without changing that policy. Two Node runs exited 1 due to probe implementation issues, which were fixed before the successful fresh-volume run. Node syntax checks, TypeScript typecheck and git diff --check exited 0.
- Legacy HTML was listed as modified at entry, but git diff was empty and its raw blob hash matched HEAD (942896ed516c10bbb2668b85d9533311659e6d4b). No content change was observed. The file and the historical SQLite diagnostics were left untouched.
- The checks cover PostgreSQL behavior on synthetic tables, including process-crash recovery. Physical power loss, storage failure, production API deadlines and ambiguous COMMIT resolution remain outside this run. Flyway is conditional. Production schema, migration verification and storage implementation retain the 005E/005F gates and 005G independent review. Ready for 005E after 005D acceptance. No 005D commit was made.

## 005E schema and migration verification

- The owner reported technical acceptance of 005D. Staged exactly the two 005D diagnostic scripts and the accepted TASK/STATUS snapshots. Staged diff check exited 0. No commit was created. 005E files and subsequent TASK/STATUS edits are unstaged.
- Implemented two versioned migrations for nine account-owned tables, ownership foreign keys, indexes, scope-aware uniqueness, least-privilege application grants and RLS. The matching ER diagram, normalization and snapshot rationale are in docs/technical/POSTGRESQL-SCHEMA.md.
- Verified Flyway Community 13.14.0 on PostgreSQL 18.7 in the isolated internal Docker network, without sign-in, license, token or paid features. The verified image digest is sha256:e0631903e07f70a9e4fa841919ff41770f67d78675180d913fc9c7c05d5f8edf. Adopted it in the opt-in migration Compose file.
- The first diagnostic run exited 1 because Flyway default validation ignored a future version. The final runner and Compose service set strict ignoreMigrationPatterns and reject unknown applied versions. Final run gleb-005e-a02a3c4b exited 0. Two concurrent migrators recorded V1/V2 exactly once, validate and info passed, checksum tampering and an ahead schema failed as expected, and a failed transactional migration left no DDL or history row before a successful retry.
- Actual gleb_app login verified all nine RLS tables with missing or different account context, denied cross-account writes and references, enforced account-scoped operation and message sequence uniqueness, rejected odd-length UTF-16LE and protected migration history and operation snapshots. pg_dump and restoration into a separate synthetic database preserved exact stored bytes and all nine policies. Both syntax and TypeScript checks exited 0.
- Synthetic databases were stopped and volumes retained. Legacy and the historical diagnostics were left untouched. Production API replay, deadline/COMMIT resolution, sequence allocation and codec wiring remain 005F work. Legacy import validation, workload measurements, release regression obligations and independent 005G review remain open. Ready for 005F after 005E acceptance.

## 005F PostgreSQL application storage

- The owner accepted 005E and Flyway Community 13.14.0, then authorized separate local commits for 005D and 005E. Both commits exited 0: 3877cdc and 1de5fb1. The 005F changes remain uncommitted. The Legacy blob still matches HEAD and historical diagnostics were left untouched.
- Opt-in PostgreSQL backend uses the approved schema and app role. Account context is transaction-local. Reads use one repeatable snapshot. Account/operation locks serialize replays, contact row locks serialize revision checks and message allocation, and mutations and immutable operation snapshots commit together. The HTTP payload limit is now 32 KiB. See docs/technical/POSTGRESQL-STORAGE.md for setup, replay, and scope.
- Final synthetic backend run gleb-005f-6a3db18f exited 0 on pinned Node 26.15.0, PostgreSQL 18.7 and Flyway 13.14.0. Verified real HTTP checks, exact UTF-16LE through HTTP and database reopening, concurrent sequences, stale revision rejection and replay after a later revision, operation conflicts across method/target, unread HTTP response replay, and pre-/post-COMMIT injected transport failure resolution. Lock timeout, abort, monotonic expiry with the timer blocked, pooled account context, idle socket cutoff and active shutdown drain passed. The runner stopped both services and retained the synthetic volume. An earlier shutdown probe failed (1) because its statistics snapshot was cached; the corrected observer passed.
- Workload: 100 contacts, 100000 synthetic rows, 30 reads of 1000 messages against 20 competing appends. HTTP read p50 5.94 ms, p95 9.53 ms, max 20.31 ms; write p95 12.46 ms. EXPLAIN ANALYZE used the account/contact/sequence index, returning 1000 rows in 0.380 ms with 40 shared buffer hits. The planner estimated 2 rows for that fresh fixture. This is a local sample, not a capacity claim.
- Typecheck, diagnostic syntax checks and git diff --check exited 0. npm test:all exited 1 with 66 passes and the same ten DEF-001–005 failures across both frontends. R-007 late-console canary made the visual assertion fail after capture (Playwright exit 1, one failure and seven passes); the ordinary visual run passed all eight (0). The first canary attempt timed out before reaching the assertion and was corrected.
- Ready to submit for independent 005G review, with the actual schema, ER diagram, implementation, workload and diagnostics linked in TASK. COMMIT loss was modeled at the driver boundary; a real network fault and physical storage loss were not exercised. Frontend switching, Legacy import, photo decoding limits, full release obligations and independent review remain open under their existing gates.

## 005F correction cycle — independent 005G HOLD

- Read the full independent report. Its archive SHA-256 matches the original ZIP and sibling digest: 11b0f01bcd49ac303fefc3ad78dde1873f41741ce38b88e7efd82e264c1ded59. The reviewer independently verified 78 files and 21 unit/HTTP checks on Node 22.16.0. No independent live PostgreSQL run was reported.
- GREV-001–010 are mapped to implementation, checks and stage assignments in docs/history/005G-CORRECTIONS.md. Applied V1/V2 are byte-identical to the reviewed snapshot. V3 provides app-role compatibility probes. No automatic migration or credential expansion was added. 005F remains uncommitted. 006 remains blocked.
- Mandatory npm run test:postgres exited 0 on pinned Node 26.15.0/PostgreSQL 18.7 using disposable generated credentials. 005C storage-disabled readiness, host bindings, container privilege and POSIX path modes passed. Windows ACL ownership/access checks passed on synthetic files. 005D, 005E and 005F each exited 0. Earlier runs exited 1 on repeated Windows ACL ownership writes, rejected V3 SQL syntax, and exhaustion of Docker's default subnet pool. Corrected the ACL and SQL issues. With owner approval, removed only specified stopped synthetic containers and unused networks; the pre/post inventory preserved all 20 existing volumes.
- 005F covered both HTTP COMMIT deadline outcomes, concurrent POST/PATCH retries and ledger counts, competing revisions, overlapping contacts in two accounts, escaped Unicode after restart, live PATCH state, cancellation before lock timeout, pool exhaustion, forced shutdown and pool reuse. Startup rejected unmigrated, ahead, mismatched checksum and RLS drift. During a DB outage readiness returned 503 within the bound and recovered while liveness stayed up. 005E restored synthetic bytes, role ownership, grants and RLS with a real application login. The test stacks stopped and synthetic volumes were retained.
- Correction workload: 100 contacts, 100000 synthetic messages, 30 reads of 1000 messages against 20 competing appends. Read p50 5.82 ms, p95 8.57 ms, max 20.18 ms; append p95 12.37 ms. PostgreSQL used the account/contact/sequence index, returning 1000 rows in 0.472 ms with 40 shared buffer hits. This remains a local sample.
- Typecheck, syntax checks and git diff --check exited 0. Full regressions exited 1 with 66 passes and the same ten DEF failures. R-007 canary exited 1 at the intended post-capture assertion (7 passes); normal visuals exited 0 (8 passes). COMMIT loss was injected, with no physical storage failure or actual network partition simulated.
- Correction archive prepared for focused independent re-review. HOLD remains until acceptance. GREV-006 remains in 006/007; full recovery remains 008 and R-008 remains 009. Existing GREV/R/SREV/DEF gates remain in force. Legacy HTML and historical diagnostics were left untouched.

## 005G final targeted verification

- GREV-002: Synthetic PostgreSQL revoked contact SELECT and ledger INSERT, enabled BYPASSRLS, and temporarily transferred table ownership to the app. Each case kept liveness up, failed readiness and refused startup. Restoring grants, role flags and ownership restored readiness; restart succeeded. The readiness check asserts effective grants, RLS status, role flags and non-ownership.
- GREV-004: Real app-role sessions seeded symmetric accounts with overlapping technical identifiers across all nine tables. Allowed and forbidden operations, unchanged foreign snapshots, and no-context checks after commit and failed-transaction rollback passed.
- GREV-009: Canonical secret destinations are verified before permissions are applied. Synthetic Windows junctions and Linux symlinks targeting inside and outside the fixtures were rejected, leaving targets untouched. POSIX secret-file symlinks were also rejected. The first runner exited 1 because the junction test's work folder overlapped the decoy; the corrected run passed. Previously approved cleanup of stopped synthetic containers and unused networks retained all 24 pre-existing named volumes.
- Node 26.15.0/PostgreSQL 18.7 mandatory acceptance exited 0 (005C–005F). Typecheck, syntax checks and git diff --check exited 0. Full regressions exited 1 with 66 passes and the same ten DEF failures. Visual canary exited 1 at the late-error assertion, and normal visuals passed 8/8 (0). Sanitized command excerpts and exit codes accompany the focused correction ZIP.
- Prior correction ZIP SHA-256 f0cebaad2889fb8d18972aaacef4346ba539ce23016303eb71b6c184ba4db55f verified. Eight changed source paths replayed byte-for-byte against it. Migrations, Legacy content, historical diagnostics and release gates are unchanged. The standalone focused re-review report was not visible; the user's supplied residual findings defined scope. HOLD remains, no 005F commit was created, and 006 has not started.

### Focused re-review evidence received

- Read the complete independent focused re-review. It resolved six findings, deferred GREV-006 to 006/007, and retained only residual GREV-002, GREV-004 and GREV-009 under HOLD. It reviewed the preceding correction package; the targeted checks above remain developer-run evidence.
- The reviewer archive with the (2) suffix matches the reviewer's SHA-256 e8fce7f2a4a816bbef995d3270fe5dc70c14a1ed83847bab1848c1cc80f111fa. Its ZIP bytes differ from the local predecessor archive, but all 80 payload files, including all 70 source files, are byte-identical. Both the reviewer payload manifest and all 20 targeted payload checksums verified (exit 0). The targeted source files still match the working tree. No further implementation changes were required by the supplied report.

### Final GREV-002 EXECUTE verification

- Readiness now checks the effective EXECUTE privilege on gleb.current_account_id() as the application role. The real PostgreSQL matrix revoked that grant, confirmed readiness 503 and liveness 200, observed exit 1 for an incompatible persistent startup, then restored EXECUTE and confirmed readiness 200 and a healthy restart.
- Mandatory npm run test:postgres passed on Node 26.15.0/PostgreSQL 18.7 (exit 0; stages 005C–005F). The first run failed at the existing idle socket check before the new regression (exit 1). The unchanged assertion passed on a fresh-volume rerun. Typecheck, diagnostic syntax and diff checks exited 0.
- The reviewer predecessor ZIP digest e8fce7f2a4a816bbef995d3270fe5dc70c14a1ed83847bab1848c1cc80f111fa and local digest f0cebaad2889fb8d18972aaacef4346ba539ce23016303eb71b6c184ba4db55f refer to archives with different entry roots but 80 byte-identical payloads. The minimal patch replays against the unchanged targeted ZIP (dbdffc12c6386672c58340c611a360ea152c19d7a2b0d680cdac6ad74cef924f), matching all 72 source files. V1–V3 remain unchanged. No 005F commit or start of 006; final focused acceptance remains pending.

## 005G final independent acceptance

The owner accepted 005F and 005G and lifted HOLD. The final review independently verified the three manifests (10/20/80 files), exact reconstruction of 72 source files, unchanged V1–V3 and final ZIP SHA-256 6b07ed2e483918da8175708936a8b0f92134434cbb272a5cca4a8106c094ff1e. GREV-001–005 and GREV-007–010 are resolved. GREV-006 remains deferred to 006/007. No acceptance blocker remains for 006. R-001–008, SREV-001–007 and DEF-001–005 retain their current stage obligations; operational recovery stays in 008 and release-suite separation in 009.

The reviewer independently passed 10 unit and 11 HTTP integration tests, synthetic readiness/COMMIT and lifecycle probes, and ten repeat idle socket checks (200–202 ms). Independent Node was 22.16.0 and Docker/PostgreSQL were unavailable. Node 26.15.0/PostgreSQL 18.7 acceptance, typecheck, Windows ACLs and browser runs remain developer evidence. The first idle diagnostic miss remains a non-blocking SREV-006/007 stability observation; the unchanged diagnostic passed on a fresh-volume rerun.
