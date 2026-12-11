# 005F correction handoff for 005G

The independent review disposition remains **HOLD** pending focused re-review. The reviewed ZIP's SHA-256 matches the independently calculated digest, `11b0f01bcd49ac303fefc3ad78dde1873f41741ce38b88e7efd82e264c1ded59`. The reviewer independently verified 78 manifest entries and passed 10 unit and 11 HTTP integration tests on Node 22.16.0. Docker, PostgreSQL and the pinned browser environment were unavailable to that reviewer. The current verification evidence is developer-run.

| Finding | Correction and verification |
|---|---|
| GREV-001 | Request/transaction code marks the COMMIT boundary. The persistent HTTP diagnostic forces expiry at that boundary, checks 503 and original-ID instructions, then verifies committed replay or first creation with one ledger row. |
| GREV-002 | Persistent Compose health queries bounded PostgreSQL readiness. The runner stops and restarts its synthetic DB and checks readiness versus liveness. The 005C gate checks storage-disabled mode. |
| GREV-003 | V3 provides app-role compatibility probes. The runner checks unmigrated, ahead, checksum mismatch and missing RLS startup rejection, followed by valid startup. Existing V1/V2 are retained. |
| GREV-004 | Concurrent identical POST and PATCH retries, competing PATCH revisions, shared IDs and overlapping contact UUIDs across two accounts. Response, final rows and operation ledger assertions run against PostgreSQL. |
| GREV-005 | Live PATCH and maximum escaped UTF-16 message values survive restart. The runner observes cancellation before lock timeout, exhausted acquisition, forced HTTP closure, absence of changes and ledger entries, and subsequent pool reuse. |
| GREV-006 | Bounded reads, pagination and representative same-contact and replay workloads remain scheduled for 006/007. |
| GREV-007 | The migration diagnostic recreates the database access grants and verifies restored owner, grants, real app-role login and RLS. Cluster-wide operational restore remains in 008. |
| GREV-008 | README links to the authoritative PostgreSQL storage contract, with correct limits and retry semantics. |
| GREV-009 | The initializer verifies local secret paths and enforces Windows ACLs and POSIX modes. The mandatory runner uses newly generated synthetic credentials and exercises both host and Linux-container checks. |
| GREV-010 | `npm run test:postgres` is the mandatory 005 PostgreSQL acceptance command. R-008 retains its 009 release gate. |

R-001–008, SREV-001–007 and DEF-001–005 retain their existing gate assignments. Fault injection models lost COMMIT acknowledgements and both eventual outcomes. It does not simulate physical storage failure or a real network partition. Developer command results and remaining limitations are in [STATUS.md history](STATUS-HISTORY.md#005g-final-independent-acceptance).

## Final targeted follow-up

| Residual finding | Implementation and regression |
|---|---|
| GREV-002 | The app-role readiness query checks effective table grants, schema access, history isolation, ownership membership, active RLS and absence of superuser/BYPASSRLS. The 005F runner revokes read and append privileges, temporarily adds BYPASSRLS and assigns table ownership, checks live readiness and startup refusal for each, then restores access and verifies recovery. |
| GREV-004 | The 005E runner seeds two full accounts through the actual app login with overlapping keys. The SQL matrix runs in both directions across all nine tables, checks allowed reads and mutations, rejects or filters foreign mutations, compares the foreign snapshot before and after each run, and checks session context after commit and failed-transaction rollback. |
| GREV-009 | The initializer rejects links and reparse points and verifies canonical path containment before applying permissions. Synthetic Windows junction and Linux symlink fixtures point both inside and outside the fixture workspace and assert that decoy targets stay untouched. |

The final independent review and owner accepted 005F and 005G. GREV-001–005 and GREV-007–010 are resolved. GREV-006 remains scheduled for 006/007. The final evidence and independent runtime limitations are recorded in [STATUS.md history](STATUS-HISTORY.md#005g-final-independent-acceptance). The versioned migrations and remaining release gates are unchanged.
