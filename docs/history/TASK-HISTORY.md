# Gleb current task — revision 1.7.0

This snapshot records prior dispositions and evidence. Use the root TASK and STATUS for current scope and state.

## Start here for a fresh management session

**Current stage:** GLEB-04-006 owner product acceptance. Technical acceptance is complete and its review HOLD was lifted. Product acceptance and an accepted-branch commit are pending. Feature development is paused. The owner authorized a recovery checkpoint on work/006 under D-051. The 005 Git anchor is `94cc52592656c1c5ca076bfadd39450254e73f22` on `develop/v0.4`. The 006 implementation and owner corrections are committed on work/006 as a recovery checkpoint. The original source snapshot is preserved in the recovery package and consolidation stash. The three historical SQLite diagnostics remain local-only. Reverify paths before any accepted commit.

**Maintenance during pause.** D-052 authorizes scoped synthetic diagnostic retention. The owner-authorized final Docker allowlist has been executed. Both owner acceptance environments stay protected. Before Windows reinstall, verify the portable backup sets and resolve or back up retained volumes whose exact state is still needed. See docs/operations/WINDOWS-RECOVERY.md.

**Next owner decision:** Approve or revise the UI-005 draft-version contract described in ARCHITECTURE and docs/acceptance/006-OWNER-ACCEPTANCE.md. The server may clear only the exact, acknowledged draft version written by the sending editor, atomically with the send. Without approval, preserve the current server draft behavior. UI-005 is not an accepted implementation.

**After approval:** Apply the narrow agreed change, test cross-tab and replay ordering in isolated synthetic services, run the applicable pinned suite and repeat owner product testing. Update the reviewed file list before a separately authorized local 006 commit. The older 41-file list predates both owner corrections and this documentation revision. Keep unrelated SQLite diagnostic files outside that commit.

**Retest:** A separate loopback retest at http://127.0.0.1:41738/ used project `gleb-006-retest-e6bd94ad` and an empty synthetic volume at verification. Startup and the dedicated browser profile are described in `.tmp/owner-retest-006/ACCEPTANCE.md` in the repository. Never reuse the owner’s Legacy profile. The earlier acceptance volume and profile are retained separately. Keep both acceptance environments intact. Use the isolated alternate-port verification procedure in docs/operations/COMPOSE.md for live diagnostics while the retest occupies port 41738.

**Remaining gates:** Do not start 007 while it is gated. Require R-004/F-10, synthetic source reconciliation, and verified recoverability before any approved real-data migration. Preserve original Legacy data and prior copies. Complete operational restore in 008, release verification in 009 and separately authorized release in 010. Keep Playwright artifact retention/cleanup and deferred organizational experiments visible in ROADMAP.

## Historical task and authorization record

The following entries retain their original scope, approvals and dated stop points. Current instructions above determine which actions are open.


The owner authorized local revision 1.5.0 synchronization and preparation of the 005C environment setup plan. The synchronization is complete. See [STATUS.md](STATUS-HISTORY.md) for evidence.

The owner accepted the read-only workspace hygiene audit and authorized a local copy of the repository and review archives outside OneDrive. The owner authorized final workspace organization. Use C:\Projects\Gleb\app as the working repository and C:\Projects\Gleb\review for review archives. Both copies have been verified. Preserve the previous copies until separate cleanup approval.

Preserve the original OneDrive repository and prototype HTML at their existing paths until legacy data migration is verified. Keep the 005B documentation handoff and all release gates and R, SREV and DEF obligations.

Pending maintenance: after separate authorization, clean up successful Playwright run directories automatically, retain failed-run artifacts for diagnosis with a defined retention period, and verify handling of interrupted runs. Existing TEMP artifacts remain in place.

The owner explicitly approved AGENTS.md 1.6.0 and the unified 005C plan on 2026-12-10, including pinned dependencies, project configuration and local commits on develop/v0.4 after applicable checks. See STATUS.md for observed results.

## 005C environment setup plan

This plan is approved. Use only synthetic data. Defer comprehensive PostgreSQL behavioral testing to 005D, application schema and migrations to 005E, and permanent storage to 005F. Retain the independent review gate at 005G.

1. Confirm virtualization, SLAT, hypervisor readiness, WSL 2 prerequisites, host resources and required privileges. Agree on the Windows/WSL 2 and Docker setup, including any reboots, before provisioning. Stop at failed prerequisites or changes outside the approved setup.
2. Verify WSL 2, the Docker engine, Compose and a disposable Linux container. Pin Node.js 26 and PostgreSQL 18 image tags and digests, verify the pg driver on Node 26, and assess PostgreSQL 18 compatibility and free-edition limits before selecting Flyway Community.
3. Validate Compose with synthetic data and a disposable database. Bind the app to host loopback, keep PostgreSQL internal, and separate admin, migration and least-privilege app roles. Verify privileges, restart and readiness behavior. Run isolated compatibility probes for pooled account-context isolation and exact UTF-16LE BYTEA round trips. Follow ROADMAP and TESTING for later schema, RLS and application checks.
4. Record commands, versions, exit codes, blockers and compatibility decisions in STATUS.md. Obtain 005C acceptance before advancing to storage implementation. Preserve independent review and release gates.

Publication, destructive operations, BIOS changes and external disclosure remain outside scope.

## 005C resume point

After the Windows reboot, confirm WSL 2 and Docker Desktop before running Compose. Use the README startup and recovery commands. Verify the Linux container runtime, image versions, host bindings, role grants and persisted synthetic data across a stop/start. Complete the remaining 005C checks and obtain owner acceptance before 005D. Flyway Community 13.14.0 remains conditional.

## 005C verification result

Post-reboot runtime checks passed. The owner reported technical acceptance of 005C by the development management chat and authorized 005D. See STATUS.md for observed results. The gleb-005c-runtime project is stopped with its synthetic volume retained.

## 005D PostgreSQL diagnostics

Run `node tests/diagnostics/run-postgres-005d.mjs` from the repository root with Docker Desktop running. Pass the Docker executable path as the first argument if it is absent from PATH. The runner creates a fresh internal Compose project and synthetic volume, kills only the verified project database container, then stops the database and retains the volume. See STATUS.md for observed results. Flyway selection, production schema and application storage retain their existing gates. The 005C commit authorization does not cover 005D.

## 005E schema and migrations

The owner reported technical acceptance of 005D. The four accepted 005D files are staged separately for a local commit. The 005E working-tree changes implement the SQL schema, account ownership, RLS and Flyway migrations. See docs/technical/POSTGRESQL-SCHEMA.md and STATUS.md for the model, verification commands and evidence. Keep 005F application storage and 005G independent review gated. No commit was authorized by the request to prepare the 005D commit.

## 005F application storage

The owner reported technical acceptance of 005E and approved Flyway Community 13.14.0. The separately authorized local commits are 3877cdc (005D) and 1de5fb1 (005E). The opt-in PostgreSQL backend and synthetic workload runner are documented in docs/technical/POSTGRESQL-STORAGE.md. Submit the schema, implementation and evidence in STATUS.md for independent 005G review. Frontend switching remains 006, Legacy migration remains 007, and organizational workflow experiments are deferred until after v0.4. No 005F commit was authorized.

## 005F corrections after independent 005G review

Independent disposition is HOLD. The reviewer digest matches the original sanitized archive. Retain the approved PostgreSQL model, Flyway, locking design and UTF-16LE representation. Review docs/history/005G-CORRECTIONS.md and the correction package before closing GREV-001–010. 006 remains blocked. GREV-006 is tracked for 006/007; full recovery remains 008 and R-008 remains 009. No 005F commit is authorized.

## 005G final targeted corrections

The owner accepted the focused re-review as evidence and retained HOLD. The scope is limited to residual GREV-002, GREV-004 and GREV-009. The standalone focused report was not available in this workspace; the supplied residual findings are the working brief. See STATUS.md for observed checks and the focused correction package. No 005F commit or start of 006 is authorized.

The complete focused re-review report was subsequently supplied and read. Its three residual findings match the targeted scope above. The reviewer evaluated the preceding correction package, so the final targeted ZIP still awaits independent acceptance.

## 005G final GREV-002 EXECUTE check

The owner accepted the final targeted review dispositions except the remaining GREV-002 P2 blocker. The only source changes are the readiness EXECUTE check for gleb.current_account_id() and the corresponding revocation/restoration regression. Submit the focused evidence for acceptance. HOLD remains in effect; no start of 006 or 005F commit is authorized.

## 005 accepted — transition to 006

005F and 005G are technically accepted and HOLD is lifted. The owner authorized one local commit of the accepted 005 changes and acceptance records. Start 006 only after that baseline commit is verified. Preserve Legacy and its original data for 007. See STATUS.md for GREV dispositions and verification limits.

## 006 frontend integration

Accepted baseline: 94cc52592656c1c5ca076bfadd39450254e73f22. GLEB-04-006 integrates the existing Modular screens with PostgreSQL when the persistent Compose override is selected. See docs/technical/FRONTEND-006.md for contracts and synthetic verification. Keep Legacy byte-identical and defer real import to 007. Photo storage and decoding constraints remain under R-004 in 006/007. No 006 commit is authorized.

The implementation and synthetic verification are ready for 006 review. See STATUS.md for observed exit codes, workload latencies and the retained Legacy failures. Keep 007 gated on 006 acceptance.

## 006 independent review correction cycle

Independent disposition is HOLD. Corrections and regression traceability for F-01–12 are recorded in [006-REVIEW-CORRECTIONS.md](006-REVIEW-CORRECTIONS.md). Submit the focused sanitized package for independent re-review. Keep R-004 as a 007 pre-migration gate. Do not commit 006 or begin 007 before the applicable acceptance and authorization.

The focused re-review retained HOLD. The second correction cycle reconciles draft versions, operation identity, presentation generations and durable preference intent. See STATUS.md for predecessor reproduction and pinned verification. Submit only the sanitized second-cycle package for focused review.

## 006 approved frontend coordination refactor

The owner approved the [coordination design and storage policy](../technical/006-COORDINATION-DESIGN.md). Implement and verify the review conditions using synthetic data and native IndexedDB. Production editing requires PostgreSQL. Modular browser compatibility is restricted to the isolated test harness. HOLD remains until independent implementation acceptance. Preserve Legacy, R-004 and the 007–009 gates.

## 006 post-refactor correction cycle

The post-refactor independent review retained HOLD. The approved coordinator, three stores, transport and history reducer remain in place. Submit the corrections for F-03–F-07 and F-11–F-13 with the pinned verification and focused sanitized package. See [finding traceability](006-REVIEW-CORRECTIONS.md#post-refactor-corrections). Keep 006 uncommitted and 007 gated.

## 006 residual post-refactor corrections

The owner accepted closure of F-03, F-04 and F-07. HOLD remains for focused review of the F-05, F-06, F-11, F-12 and F-13 corrections. See [residual finding traceability](006-REVIEW-CORRECTIONS.md#residual-post-refactor-corrections) and STATUS.md. Keep 006 uncommitted and 007 gated. R-004 remains mandatory before real-data migration.

## 006 root-cause correction

HOLD remains. The focused scope covers transaction completion, cache and notification effects, projection freshness, draft comparison baselines and batch migration activation. See the [responsibility audit and traceability](006-REVIEW-CORRECTIONS.md#root-cause-correction) and STATUS.md. Submit the sanitized package for focused acceptance. Preserve the existing architecture and all acceptance gates. Keep 006 uncommitted and 007 gated.

## 006 durable ordering and migration eligibility

The owner accepted F-05 closure and retained HOLD. F-12 covers durable same-field ordering and journal rereading. F-13 covers eligibility across fresh imports, predecessor upgrades and reopened current markers. See the [focused traceability](006-REVIEW-CORRECTIONS.md#durable-ordering-and-migration-eligibility) and STATUS.md. Keep 006 uncommitted and 007 gated. Preserve F-10/R-004 before real-data migration.

## 006 product scope and final corrections

The owner approved a primarily personal AI messenger with occasional use by a few additional users. See the [approved scope](../technical/006-COORDINATION-DESIGN.md#approved-product-scope) and STATUS.md. HOLD remains pending focused independent review. Keep 006 uncommitted and 007 gated.

## 006 imported-draft containment

The owner accepted F-12 and the F-13 preference provenance correction. The remaining scope is F-13 imported-draft containment and its F-11 regression. Keep 006 uncommitted and 007 gated. Preserve F-10/R-004 before real-data migration.

## 006 logical draft-version containment

HOLD pending acceptance. The remaining F-13/F-11 scope covers quarantine after a newer draft occupies the active slot and exclusion of quarantined pending PATCH records from synchronization. R-004 remains mandatory before real-data migration.

## 006 witnessless draft containment

Management verified both previous F-13 scenarios. The remaining scope is the witnessless-marker dispatch leak and its F-11 regression. Keep 006 uncommitted and 007 gated.

## 006 final technical acceptance

The owner accepted 006 and lifted HOLD. F-13 and F-11 are closed. The next steps are isolated synthetic product acceptance and a local commit after explicit owner authorization. R-004 remains mandatory before real-data migration. Preserve original Legacy data and the 008 operational recovery and 009 release verification gates.

## 006 owner product acceptance corrections

Product acceptance is pending. See [UI-001–006 evidence and the UI-005 proposal](../acceptance/006-OWNER-ACCEPTANCE.md). UI-005 requires an explicitly approved draft-version contract. Keep 006 uncommitted and 007 gated.
