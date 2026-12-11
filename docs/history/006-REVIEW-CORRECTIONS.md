# GLEB-04-006 independent review corrections

Disposition remains HOLD pending focused independent re-review and owner acceptance. Baseline `94cc52592656c1c5ca076bfadd39450254e73f22`. The predecessor archive SHA-256 `18216e0e5f461dd7743c21062f55f5c797c31fa061082c10db8ca805412980af` matches the independent review digest.

| Finding | Correction and verification |
|---|---|
| F-01 | Per-tab draft records and exact-version acknowledgment. Controlled unit interleaving and real PostgreSQL competing writes verify that the losing input is retained. DEF-003–005, R-003, R-005, SREV-007. |
| F-02 | Browser-compatibility writes share a Web Lock and merge edited fields into the latest state. The local send journal survives reload before the lock grants the write. A three-tab browser regression verifies overlapping sends and a stale profile save. DEF-001/002, R-003, R-005. |
| F-03 | Mutation journal persists in the same browser profile and origin. Coalesced local retries, cross-tab coordination, captured operation records and conditional cleanup preserve method, path, payload and identity. Fault-injection unit tests and PostgreSQL response-loss checks exercise both types of retry. SREV-001/004/007. |
| F-04 | Navigation, contact previews, fetched ranges, draft baselines and acknowledged messages are coordinated independently. The browser test controls deferred reads, writes and stale page failures. The live test traverses all initial IDs and sequences during concurrent appends and replays and covers 0, 1, 49, 50, 51, 100 and 101 messages. GREV-006, R-003, SREV-007. Import-scale workload verification remains 007. |
| F-05 | Contact editor entry initializes draft history through the standard chat route. Persistent conflict actions survive reload. A live test enters a draft immediately after contact creation and exercises explicit recovery. DEF-003–005, R-003, R-005, SREV-007. |
| F-06 | Explicit preference intents preserve the expected baseline through a queued reversal. An uncertain PUT is observed and retained for explicit reconciliation when observed values differ. Controlled unit tests cover reversal and an intervening change after a lost response. R-003, R-005, SREV-001. |
| F-07 | Validated synchronous or confirmed publication, recursive freezing and page bounds/uniqueness/order/cursor validation. Direct fault tests cover the original invalid snapshot, async false and malformed page cases. R-001–003. |
| F-08 | Route-scoped 100 KiB editor envelope with the existing text limits. A real HTTP regression exercises worst-case escaping, NUL, lone surrogates, emoji and the original message cap. R-002, SREV-002/003. |
| F-09 | Require recognized health shape and persistent readiness. Disable the mutable UI when unconfirmed. Mode tests and browser reload tests check the unavailable and recovery paths and verify the compatibility snapshot is preserved. R-002/003/005. |
| F-10 | R-004 remains a mandatory 007 pre-migration gate. See the [photo requirements](../technical/FRONTEND-006.md#r-004-pre-migration-gate). No real-data import until verified. |
| F-11 | Added routine unit, HTTP and browser regressions and extended pinned PostgreSQL diagnostics. Existing historical Legacy assertions remain. The contact photo test now waits for the asynchronous editor save to finish before reload and retains its original post-reload assertion. R-005/006/007 and SREV-007 remain tracked under existing gates. |
| F-12 | Settings explain the active storage mode and expose uncertain preferences. Contact, chat and preference UI distinguish storage or network failure from browser quota. The current API is documented in [FRONTEND-006.md](../technical/FRONTEND-006.md). |

The accepted PostgreSQL architecture, schema, Flyway migrations, ledger and server pagination design remain in place. R-008 remains in 009, GREV-007 operational recovery in 008, and all prior R/SREV/GREV/DEF obligations remain subject to their existing gates. A new review context must use only the sanitized package. See STATUS.md for observed commands and limits.

## Second correction cycle

The focused re-review reproduced residual coordination defects and retained HOLD. Its archive SHA-256 is `d601d179e1a77809a6b5d482539243dbbf3e50f4119ea1074d5cb8a2aea1ddd3`. The corrective invariant is that user intent, transport identity, confirmed values and screen state have separate lifetimes. An acknowledgment is applied only to the matching intent or version. Navigation can change presentation while a durable intent remains recoverable.

| Finding | Second-cycle change and targeted evidence |
|---|---|
| F-01 / F-05 | Both Modular modes isolate same-contact draft ownership. Synchronized draft records retain their logical version through acknowledgment and reload. Tests cover compatibility competition, PATCH-before-POST and POST-before-PATCH with later editing. PostgreSQL uses the existing draft compare guard. |
| F-02 | After the compatibility lock refreshes a stale snapshot, visible chat and list reconcile for the same navigation generation. The browser test checks a separate stale reader against the confirmed timeline. |
| F-03 | A new action creates a new immutable operation ID even when payloads match. Recovery requires the captured record. A stale action whose record is already resolved sends no request. The unit and PostgreSQL diagnostics distinguish independent identical and different sends. Contact recovery keeps later form edits. |
| F-04 / F-07 | Empty history is a valid boundary. Missing pages are bridged, previews advance by sequence, and cross-page ID or sequence collisions reject publication. A send acknowledgment that conflicts with confirmed history retains its journal. Background rendering preserves focus, selection and the scroll anchor and skips the entry animation. |
| F-06 / F-12 | Preference intentions are recorded before waiting for a prior PUT. Profile form reversals are captured against the last requested fields. Definitive validation rejection releases the rejected entry, conflicts and uncertain results remain actionable, and unrelated keys can continue. Status feedback accompanies settings and profile saves. |
| F-11 | Controlled predecessor reproductions and regressions now distinguish separate mutations from recovery. Added direct tests for acknowledgment correspondence, stale controls and conflicting merged histories, plus browser coverage for empty-range gaps, profile reload and stale rendering. |

F-08 and F-09 retain the previously reviewed transport and fail-closed paths. F-10/R-004 remains mandatory before real-data import in 007. No schema, ledger, Flyway migration, accepted backend storage implementation, Legacy fixture or release gate changed during this cycle.

## Post-refactor corrections

The independent review verified the IndexedDB refactor archive SHA-256 `9dc04f535c5bb1721cf9277965a61f03fd7708779afae235ac515c6777bf1619` and retained HOLD. Its Node 22.16.0 runtime independently passed the then-current 38 unit and HTTP tests. Its browser navigation was blocked, and it did not run pinned PostgreSQL. The corrections retain the three stores, the existing coordinator, transport and history reducer.

| Finding | Targeted regression and correction |
|---|---|
| F-03 | Browser recovers creation, receives an uncertain PATCH and finds the recovery action for the bound UUID, including after reload. |
| F-04 | Browser pauses receipt completion, releases a late list summary and observes the follow-up page. A separate cross-tab notification probe confirms the app fetches authoritative history. The notification itself adds no message. |
| F-05 | Unit tests prevent enqueue/dispatch of consumed drafts and check fresh-owner and authoritative draft projections. The server-text recovery control requires explicit action. Live PostgreSQL verifies that a same-text server draft survives send recovery. |
| F-06 | Unit tests cover old convergence versus a newer authoritative read and a valid queued correction after definite rejection. Explicit discard of an uncertain predecessor preserves ambiguity. The queued correction continues only when the durable predecessor establishes a valid comparison baseline. |
| F-07 | Tests reject bot-role send acknowledgments and invalid cursor/exhaustion combinations before durable publication. The accepted contiguous per-contact sequence and exact stored text remain the reference. |
| F-11 | Controlled event-ordering tests exercise the actual browser UI and native IndexedDB alongside the unchanged DEF and visual assertions. |
| F-12 | Controlled local write failures verify that identical profile input can be submitted again and visible draft recovery actually persists and synchronizes the input. |
| F-13 | Native IndexedDB tests quarantine a migrated send with foreign draft context and check destination collisions and changed retirement semantics. The coordinator independently rechecks owner, target, version and submitted input before consuming a draft. Quarantined originals remain available for explicit local export. |

F-01/F-02/F-08/F-09 retain prior accepted dispositions and regression coverage. F-10/R-004 remains mandatory before real-data import. Server draft versioning remains required before multi-device deployment. Existing R/SREV/GREV/DEF, 008 recovery and 009 release gates remain in force.

## Residual post-refactor corrections

The owner accepted closure of F-03, F-04 and F-07. The focused re-review retained HOLD for the findings below. The reviewed predecessor archive digest is `0c383f778b91707aaa0ef56839bf7e40b636836ac1b26022dd769ffc9c1dc743`.

| Finding | Decision and verification |
|---|---|
| F-05 | A known unconsumed draft stamp survives synchronization even when its text matches an old send. A historical PATCH receipt completes its original attempt and clears failure flags for that stamp. An authoritative page determines the current draft projection. The unit test forces lost Alice acknowledgment followed by a confirmed Bob write and retry of Alice. Chromium verifies a new same-text draft remains available in the composer after navigation. |
| F-06 | Discard targets captured IDs and requests an authoritative preference read. A failed read leaves the last projection explicitly unconfirmed with a visible recheck action. Unit and Chromium cases cover immediate availability and a failed observation followed by recovery, with the actual applied theme checked. |
| F-12 | Profile fields advance submission eligibility independently when their durable outcomes warrant it. In-flight values only detect reversals. Chromium aborts both overlapping enqueues and verifies that the same first value can subsequently be saved. |
| F-13 | Import stages destinations in native IndexedDB. A verified marker records source-to-destination correspondence and draft ownership before any localStorage key is retired. A second IndexedDB commit activates destinations after retirement and final revalidation. Verification failure quarantines the affected records, and lost quiescence blocks the remaining import. Original material and unresolved verification metadata remain available for local export. Central dispatch guards cover startup preference processing and explicit mutation recovery. Native tests cover source changes, lost quiescence, interrupted staging, and reopening after retirement interrupted activation. |
| F-11 | Four targeted unit assertions and three Chromium assertions reproduced the residual defects before editing. Replaying all eight targeted browser probes against the retained predecessor also reproduced their failures. Post-correction UI and native IndexedDB checks cover observable results and durable records, including the retirement interruption ordering and an older unresolved marker. |

IndexedDB and localStorage commit independently. Only a committed verification marker permits resuming a missing source after interrupted retirement. The test interrupts the local API boundary and reopens native IndexedDB. Physical storage loss, eviction, and cross-device draft ownership remain outside this evidence. F-10/R-004 still applies before any real-data migration.

## Root-cause correction

The residual package is the comparison anchor. Before editing, a local snapshot preserved the exact bytes of all 43 currently changed paths against HEAD `94cc52592656c1c5ca076bfadd39450254e73f22`. Its manifest is retained alongside the working copy and is excluded from external review material.

| Responsibility | Invariant and evidence |
|---|---|
| `mutation-coordinator.js` | All nine former `changed()` sites now use the same transaction wrapper. It also covers dispatch claims and preference replacement. The transaction's completion determines persistence. Cache refresh and broadcast are independent effects with failure isolation. Controlled tests cover creation, editor binding, send replay, receipt application, draft retention and preference enqueue, confirm, discard and replacement across cache and notification faults. The POST/PATCH claim transaction checks the durable record and migration marker. Preference claims also check field dependencies in that transaction. |
| `preferences-sync.js` | A failed enqueue is reported only if its transaction fails. Once enqueue succeeds, each captured ID is preserved. If later processing fails, the coordinator reads the durable field outcome and preserves the original recovery identity even if the read fails. The other field can complete. The last confirmed projection remains visible with explicit unconfirmed status when observation fails. Tests reverse the field that fails and assert both durable state and projection status. |
| `persistent-drafts.js` | A receipt completes the original mutation. Historical receipts remain unapplied until an authoritative read reconciles the projection. A failed read has an actionable status and cannot mark an acknowledged write as lost. New edits over synchronized or consumed versions capture the latest observed baseline. Unsent edits keep their comparison baseline. An earlier successful write can advance the baseline of a later unsent version only if it still shares the earlier baseline. Tests cover response loss, receipt replay, both observation orders, failed observations and the subsequent conditional PATCH. |
| `recovery-store.js` | All validated candidates stay staged through source retirement. The final IndexedDB transaction rechecks destinations, ownership, source absence and quiescence. It activates the verified subset together and preserves quarantined originals and reasons. A failed final transaction leaves the entire subset staged. Native IndexedDB tests reverse two source orders, probe automatic and explicit dispatch after the first retirement, abort the final transaction, reopen the database and verify each original intention dispatches once. |

The browser locks coordinate supported tabs. IndexedDB cannot make source retirement atomic with localStorage, and a quiescence observation cannot exclude a legacy writer that bypasses the coordination protocol. The durable verification witness and final batch recheck bound the supported restart behavior. Physical storage loss, browser eviction and multi-device draft versioning remain outside these tests. F-10/R-004 and the 007–009 gates remain in force.

## Durable ordering and migration eligibility

The owner accepted closure of F-05. F-03, F-04 and F-07 remain closed. The shared durable completion wrapper remains in place.

| Finding | Invariant and evidence |
|---|---|
| F-12 durable order | Enqueue links the latest unresolved durable predecessor after the last confirmed or converged intent for that field. Dispatch checks all earlier unresolved intentions and follows persisted dependencies within the claim transaction. An older unresolved intent behind a later confirmed or converged intent becomes superseded without HTTP. Explicit replacement takes the selected ordering slot, leaving later intentions intact. Explicit discard releases the slot, with the conditional comparison still protecting server state. The bounded tests abort an older claim, attempt a reversal in the same or a new controller, and restart to process both in order. A seeded newer confirmation fences an older queued record. |
| F-12 journal visibility | Chat, contact editor and settings expose a reread action for a stale journal. Failed reloads leave the stale indicator active. Successful rereads reveal the original recovery identity without repeating the mutation. The Chromium case injects a cache read failure during a lost response and checks both the visible recovery control and transport count. |
| F-13 reopened eligibility | Reopening an import marker reconciles activated plans with persisted quiescence loss, unresolved keys and reappearing legacy sources. Ambiguous pending identities become durably ineligible. A reappearing source is captured separately from the original material when available. Confirmed receipts retain their historical data and remain usable as receipts without dispatch. Native IndexedDB tests cover completed v2 partial activation and reopened v3 across automatic PUT, explicit PUT replacement and POST/PATCH retries. The supplied synthetic reappearing-source probe reproduces a stale PUT on the predecessor and confirms zero PUTs after correction. |
| F-11 regression evidence | The predecessor probes exercise two controller/restart orderings, the later confirmation fence, stale journal visibility and both classes of migration marker. Final verification retains the accepted F-05 scenarios, native batch activation abort, all five Modular DEF assertions, the five historical Legacy failures and R-007. |

The migration checks use the existing Web Locks protocol and separate IndexedDB and localStorage persistence. Physical storage loss and browser eviction remain outside the test model. F-10/R-004 and all release gates remain in force.

## Product scope and final corrections

F-12 provides a manual journal reread in persistent chat, editor and settings even when a missed cross-tab notification leaves the cached view apparently current. Rereading makes pending operations visible without sending another request.

F-13 checks the provenance of preference replacements and dependency chains in the dispatch transaction. Newly claimed records retain their derivation when the execution dependency is removed. An ambiguous chain cannot dispatch through a derived identity. A fresh independent intention can proceed without inheriting a blocked predecessor. The older import path reuses the same source identity matching rule. Verified import activation and ordinary receipt recovery retain their existing paths.

F-11 adds a regression for automatic and explicit dispatch of a replacement derived from a quarantined source, followed by a fresh independent intention. The acceptance runs retain the existing journal reread, migration, restart, draft and database regressions.

## Final imported-draft containment

F-12 and the F-13 preference correction are accepted. When an activated draft source becomes ambiguous, its matching version moves atomically to a quarantined key in the same store. The active slot remains available for fresh input. Dispatch checks the quarantined owner, contact and stamp before claiming pending operations. Confirmed receipts and original source material are retained.

The importer uses the recorded stamp or the original source stamp when present. A still-activated predecessor marker with neither witness treats the occupied slot as ambiguous once and records that stamp. Reopening a quarantined plan can only match its recorded version. This protects independent input from subsequent quarantine passes.

F-11 reproduces the v2 and v3 leak and verifies zero automatic or derived dispatch, preservation of the draft and receipt, and successful persistence of fresh input through a further reopen. No changes were made to Legacy migration gates or R-004.

## Logical draft-version containment

The immutable owner, contact and recorded stamp identify quarantine independently of the active slot. If a newer draft occupies the slot, the importer records the original version's exclusion and preserves the newer draft. Mutations derived from the quarantined version become ineligible for ordinary selection in the same transaction. The durable claim also checks the quarantine key. Confirmed receipts and original and reappearing material remain available.

This supersedes the earlier witnessless fallback. An old marker without an original stamp remains unresolved without assigning the active draft's stamp to it. F-11 reproduces both reviewer orderings on v2 and v3, then checks independent synchronization, preserved material and receipt, and blocked original retry after reopening.

For an ambiguous witnessless marker, containment now holds pre-existing input and pending operations for the affected owner and contact once. The existing active draft is archived under its own identity and exported separately from the original source material. No imported identity is assigned. The durable marker prevents subsequent reopens from holding fresh explicit input. F-11 verifies zero automatic dispatch and blocked retry, then confirms that explicitly entered input synchronizes after reopening and the two kinds of recovery material remain available.

## Final acceptance

The owner accepted 006 and lifted HOLD on 2026-12-11. The independent reviewer closed F-13 and the remaining F-11 coverage after eight controlled containment probes. F-01–F-09 and F-12 retain their accepted dispositions. The reviewer verified 14 manifest payloads and inspected the correction patch. Exact full-snapshot reconstruction came from management and the local working-tree audit. Native IndexedDB and live PostgreSQL execution came from the pinned developer evidence. R-004, 008 operational recovery and 009 release verification remain applicable.
