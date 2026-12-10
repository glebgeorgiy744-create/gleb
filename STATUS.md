# Status — 2026-12-10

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

Historical 005B handoff. The owner has since approved the unified 005C plan. Verify the pinned stack with synthetic data before storage implementation. See [DECISIONS.md](docs/DECISIONS.md) for the debt registers and [TESTING.md](docs/TESTING.md) for verification and independent review gates. A fresh, authorized read-only review session can replace routine archive handoffs once local access and data-handling permission are verified. Final acceptance remains human-gated.

## Local workspace relocation

- The owner accepted the hygiene audit and authorized a local copy. The initial working copy was %USERPROFILE%\Projects\gleb and the two review ZIPs were copied to %USERPROFILE%\Projects\gleb-review.
- SHA-256 matched for all 1,073 repository files and both review ZIPs before the coordination update. HEAD, branches, tags, reachable and reflog history, and tracked and untracked working-tree status matched. Git fsck --full exited 0 and reported two dangling trees. Only TASK.md and STATUS.md were updated in the copy after verification.
- Keep the original OneDrive repository and gleb-messenger-prototype.html in place until legacy data migration is verified. Playwright artifact cleanup is pending maintenance in [TASK.md](TASK.md).

## Final workspace

- The verified working repository is C:\Projects\Gleb\app and the two review ZIPs are in C:\Projects\Gleb\review. Open the app folder with File → Open Folder in VS Code.
- Before updating TASK.md and STATUS.md in the final copy, SHA-256 matched for all 1,073 repository files and both ZIPs. Git HEAD, refs, reflog history and working-tree status matched. Git fsck --full exited 0.
- Retain both previous copies until separate cleanup approval. Keep the original v0.3 HTML at its existing OneDrive path until legacy data migration is verified. 005C still awaits authorization.

## Local revision 1.5.0 synchronization

- Validated the six expected ZIP entries and read all payloads with `tar -xOf` (exit 0). Archive SHA-256: `aaecc71d83ccbc47fd9bce36b3065aa2ea8ca63754c9885961e53ea2023d373e`. Imported AGENTS.md and all five docs, with local status wording reconciled. The archive excludes TASK.md and STATUS.md. Existing coordination evidence was retained and the [005C plan](TASK.md#005c-environment-setup-plan) added.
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
- Implemented two versioned migrations for nine account-owned tables, ownership foreign keys, indexes, scope-aware uniqueness, least-privilege application grants and RLS. The matching ER diagram, normalization and snapshot rationale are in docs/POSTGRESQL-SCHEMA.md.
- Verified Flyway Community 13.14.0 on PostgreSQL 18.7 in the isolated internal Docker network, without sign-in, license, token or paid features. The verified image digest is sha256:e0631903e07f70a9e4fa841919ff41770f67d78675180d913fc9c7c05d5f8edf. Adopted it in the opt-in migration Compose file.
- The first diagnostic run exited 1 because Flyway default validation ignored a future version. The final runner and Compose service set strict ignoreMigrationPatterns and reject unknown applied versions. Final run gleb-005e-a02a3c4b exited 0. Two concurrent migrators recorded V1/V2 exactly once, validate and info passed, checksum tampering and an ahead schema failed as expected, and a failed transactional migration left no DDL or history row before a successful retry.
- Actual gleb_app login verified all nine RLS tables with missing or different account context, denied cross-account writes and references, enforced account-scoped operation and message sequence uniqueness, rejected odd-length UTF-16LE and protected migration history and operation snapshots. pg_dump and restoration into a separate synthetic database preserved exact stored bytes and all nine policies. Both syntax and TypeScript checks exited 0.
- Synthetic databases were stopped and volumes retained. Legacy and the historical diagnostics were left untouched. Production API replay, deadline/COMMIT resolution, sequence allocation and codec wiring remain 005F work. Legacy import validation, workload measurements, release regression obligations and independent 005G review remain open. Ready for 005F after 005E acceptance.

## 005F PostgreSQL application storage

- The owner accepted 005E and Flyway Community 13.14.0, then authorized separate local commits for 005D and 005E. Both commits exited 0: 3877cdc and 1de5fb1. The 005F changes remain uncommitted. The Legacy blob still matches HEAD and historical diagnostics were left untouched.
- Opt-in PostgreSQL backend uses the approved schema and app role. Account context is transaction-local. Reads use one repeatable snapshot. Account/operation locks serialize replays, contact row locks serialize revision checks and message allocation, and mutations and immutable operation snapshots commit together. The HTTP payload limit is now 32 KiB. See docs/POSTGRESQL-STORAGE.md for setup, replay, and scope.
- Final synthetic backend run gleb-005f-6a3db18f exited 0 on pinned Node 26.15.0, PostgreSQL 18.7 and Flyway 13.14.0. Verified real HTTP checks, exact UTF-16LE through HTTP and database reopening, concurrent sequences, stale revision rejection and replay after a later revision, operation conflicts across method/target, unread HTTP response replay, and pre-/post-COMMIT injected transport failure resolution. Lock timeout, abort, monotonic expiry with the timer blocked, pooled account context, idle socket cutoff and active shutdown drain passed. The runner stopped both services and retained the synthetic volume. An earlier shutdown probe failed (1) because its statistics snapshot was cached; the corrected observer passed.
- Workload: 100 contacts, 100000 synthetic rows, 30 reads of 1000 messages against 20 competing appends. HTTP read p50 5.94 ms, p95 9.53 ms, max 20.31 ms; write p95 12.46 ms. EXPLAIN ANALYZE used the account/contact/sequence index, returning 1000 rows in 0.380 ms with 40 shared buffer hits. The planner estimated 2 rows for that fresh fixture. This is a local sample, not a capacity claim.
- Typecheck, diagnostic syntax checks and git diff --check exited 0. npm test:all exited 1 with 66 passes and the same ten DEF-001–005 failures across both frontends. R-007 late-console canary made the visual assertion fail after capture (Playwright exit 1, one failure and seven passes); the ordinary visual run passed all eight (0). The first canary attempt timed out before reaching the assertion and was corrected.
- Ready to submit for independent 005G review, with the actual schema, ER diagram, implementation, workload and diagnostics linked in TASK. COMMIT loss was modeled at the driver boundary; a real network fault and physical storage loss were not exercised. Frontend switching, Legacy import, photo decoding limits, full release obligations and independent review remain open under their existing gates.

## 005F correction cycle — independent 005G HOLD

- Read the full independent report. Its archive SHA-256 matches the original ZIP and sibling digest: 11b0f01bcd49ac303fefc3ad78dde1873f41741ce38b88e7efd82e264c1ded59. The reviewer independently verified 78 files and 21 unit/HTTP checks on Node 22.16.0. No independent live PostgreSQL run was reported.
- GREV-001–010 are mapped to implementation, checks and stage assignments in docs/005G-CORRECTIONS.md. Applied V1/V2 are byte-identical to the reviewed snapshot. V3 provides app-role compatibility probes. No automatic migration or credential expansion was added. 005F remains uncommitted. 006 remains blocked.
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
