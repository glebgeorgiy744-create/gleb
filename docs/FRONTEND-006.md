# GLEB-04-006 frontend integration

The owner approved the [IndexedDB coordination design](006-COORDINATION-DESIGN.md) and superseded the earlier browser-only operating policy. Editable Modular browser compatibility is restricted to isolated synthetic regression testing. PostgreSQL is required for production editing.

The accepted PostgreSQL baseline is `94cc52592656c1c5ca076bfadd39450254e73f22`. Start editable production mode with the existing PostgreSQL Compose override. Base Compose supports infrastructure diagnostics with editing disabled. The isolated browser test server enables synthetic compatibility explicitly. The persistent frontend never reads the old Legacy storage key. Real import remains in 007.

## Browser and server contracts

- `GET /api/v1/contacts` returns contact summaries and one message preview each. `GET /api/v1/contacts/:id/page` reads a consistent snapshot with at most 50 messages and the contact draft. The optional `before` cursor is an exclusive sequence bound. The browser requests earlier pages explicitly and de-duplicates messages by technical ID. The original conversation API stays available for pre-006 backend callers.
- Contact edits use the accepted PATCH revision and operation-ledger contract. The optional editor fields are validated alongside the original name and revision. Creation uses a client-generated technical contact UUID and a POST operation ID. A revision conflict preserves the editor fields and requires an explicit new save against the refreshed revision.
- Each new action allocates a separate operation ID and persists method, target and body in IndexedDB before sending. The explicit recovery control captures that immutable ID. Recovery can read a retained receipt when a previous attempt resolved the same operation. It reports missing records as unknown. Use the same retained browser profile, origin and PostgreSQL account/deployment. Use a separate profile or origin for a replaced database. The application stores no credential in IndexedDB.
- PostgreSQL draft updates use the existing ledger and exact UTF-16LE compare guard. Receipt commit consumes only the captured local owner/version. Server draft ownership cannot be proved by the existing hash alone. The receipt records the preservation decision and offers explicit review. Server-side draft versioning remains a prerequisite for multi-device deployment.
- PostgreSQL profile text and settings use a conditional PUT scoped to explicitly edited fields. Each queued intention is durable before execution. Definitive validation rejection removes the rejected record. After response loss, observing the requested values confirms convergence. If the values differ, the affected fields remain available for explicit reconciliation. A later read cannot establish a historical COMMIT outcome. Profile and contact photographs retain device-local persistence pending R-004.

Production requires verified PostgreSQL readiness and an available IndexedDB recovery store before editing. Close older tabs before upgrading recovery data. Valid former recovery records are imported and verified before retiring their keys. Ambiguous records stay in the original storage. Compatibility tests use field-scoped updates and browser Web Locks to coordinate same-origin Modular tabs. The original Legacy prototype does not participate in this lock protocol. Preserve its source and data for 007.

The contact editor permits a 120 UTF-16-unit name and four fields of up to 4,000 units each. Expanded contact mutations accept up to 100 KiB for JSON escaping. Existing message, draft and preference bodies retain the 32 KiB cap.

## R-004 pre-migration gate

Before any real-data import, verify account-owned photo persistence and atomic reference replacement, actual image format, byte and pixel bounds before expensive decoding, decoder resource limits, malformed and truncated image handling, preservation of the previous image on failed writes, and safe navigation while processing. Synthetic migration preflight must detect unsupported images and reconcile every retained source record without modifying the original Legacy data.

## Verification

```powershell
npm run typecheck
npm run test:all
node tests/diagnostics/run-postgres-006.mjs
```

The last command needs Node 26.15.0, Docker Desktop, and the project's Playwright Chromium. Pass the absolute Docker executable path as the first argument if it is absent from PATH. It creates a new allowlisted working copy, credentials and database with synthetic data. It requires the loopback app port 41738 to be free and stops its services without removing volumes.

The workload measures 50-message pages of a conversation with 1,000 messages of 800 UTF-16 units, alongside appends to the same contact and operation replays. The preceding 005 measurements remain a separate workload. Record the observed measurements and regression outcomes in STATUS.md. Keep operational recovery, complete release-suite separation and Legacy import under their existing stage gates.
