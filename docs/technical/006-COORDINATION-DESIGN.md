# GLEB-04-006 approved coordination design

The owner approved the independent design conditions. 006 remains on HOLD pending implementation review. PostgreSQL is the sole authoritative production store. Native IndexedDB provides replaceable, same-profile, same-origin recovery through `mutations`, `drafts` and `metadata`. Keep HTTP, coordination and history reconciliation separate. Preserve the PostgreSQL ledger, API, Flyway migrations, exclusive pagination cursor and UI.

1. **Completion and retention.** Persist immutable intention, identity, draft owner/version and transaction-assigned order before dispatch. Await IndexedDB transaction completion. Dispatch HTTP outside the database transaction. A validated response becomes a durable receipt in the same transaction that consumes the exact draft version and records outstanding effects. Apply confirmed results monotonically after that transaction. Retain recovery records while effects are outstanding. An absent record is an unknown recovery result. Contact creation retains its recovered UUID/revision and editor association. No new runtime dependency or persistent history cache.
2. **Draft cleanup.** Preserve any server draft whose exact version ownership cannot be proved. The existing content hash can match a newer same-text draft. Record that limitation and expose explicit reconciliation. Track server draft versioning before multi-device deployment. Local acknowledgments target the original draft owner and logical version, even when another tab performs recovery. An earlier draft response must not restore consumed input.
3. **Preferences.** Each field gets its own durable ordered intention and dependency under a shared UI action ID. Unrelated fields can progress. Report partial outcomes. Capture the precise IDs for a recovery/discard decision before any asynchronous observation. A matching read establishes convergence. The existing conditional PUT cannot establish historical execution after response loss.
4. **Storage policy.** Editable production requires PostgreSQL readiness and IndexedDB recovery storage. Editable Modular compatibility remains available only through the isolated synthetic test harness. Retain its DEF checks and stable local message IDs. Keep Legacy source and original user data intact. Neither health errors nor recovery failures select compatibility mode.

Versioned migration imports validated recovery records with exact bodies and IDs, verifies them before retiring old keys and retains malformed or ambiguous material for explicit recovery. Close old tabs before upgrading. Keep credentials outside recovery storage. Request strict IndexedDB durability where supported. Site-data loss, profile changes and browser eviction bound the guarantee.

The implementation retains receipts throughout 006. No automatic purge can discard recoverable effects. A replaceable recovery database is valid only for the same PostgreSQL deployment and the configured single account. Use a separate browser profile or origin when replacing the backend. No network history is persisted as a client cache.

Use the existing same-origin Web Locks for operation and resource dispatch. Cross-tab notifications invalidate projections. History distinguishes verified coverage, highest observed sequence, older cursor/exhaustion, pending fetches and unresolved gaps. Navigation controls presentation only.

Run the complete pinned acceptance suite and deterministic design-review interleavings on the final source, including real IndexedDB abort, migration and cross-tab recovery. Preserve R/SREV/GREV/DEF obligations, R-004 before real-data import and the existing 007–009 gates.

## Approved product scope

The owner approved a primarily personal AI messenger with occasional use by a few additional users. Preserve data integrity, ordinary restart recovery, idempotency, persistent drafts and account isolation. Prefer server-confirmed UI updates over speculative synchronization.

Ambiguous recovery records from unreleased experimental builds require no automatic execution. Keep their source material and provenance for controlled recovery. Block automatic dispatch, direct retry and derived dispatch while provenance is unresolved. The local export supports inspection. Ordinary current-version recovery and all Legacy migration requirements remain in force.
