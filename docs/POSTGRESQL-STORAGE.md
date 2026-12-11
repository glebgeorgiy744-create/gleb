# PostgreSQL application storage — GLEB-04-005F

The backend uses the [005E schema and ER diagram](POSTGRESQL-SCHEMA.md). This document records the accepted 005 storage contract. The 006 additions cover contact listing and creation, bounded conversation pages, drafts, profile text and settings. See [FRONTEND-006.md](FRONTEND-006.md) for their contracts. Photos remain device-local pending R-004. Legacy import remains in 007.

Run the isolated, synthetic diagnostics from the repository root with Docker Desktop running. Stop any other Gleb app listening on port 41738 before launching the runner. Pass the absolute Docker executable path as the first argument if it is absent from PATH.

```powershell
npm run test:postgres
```

For manual synthetic operation, initialize local credentials, migrate, and then start the app. Use the same Compose project name throughout. Stop the services to release the port and keep the volume.

```powershell
node infra/init-local-secrets.mjs
docker compose -p gleb-storage -f compose.yaml -f compose.migrations.yaml -f compose.storage.yaml run --rm migrate
docker compose -p gleb-storage -f compose.yaml -f compose.migrations.yaml -f compose.storage.yaml up --build -d --wait app
docker compose -p gleb-storage -f compose.yaml -f compose.migrations.yaml -f compose.storage.yaml stop app db
```

The server selects the seeded local account. Client requests carry no account authority. Each adapter transaction uses one pooled connection with transaction-local account context. Ownership predicates and database RLS both apply. Conversation reads use one repeatable snapshot. Writes serialize an operation key before locking its target contact, so replays can return the original result before revision checks and concurrent message inserts allocate distinct sequence numbers. The immutable operation snapshot and its mutation commit together.

Persistent PATCH and POST require a caller-supplied operation ID. After a response loss or a `commit_unknown` error, resend the same method, target, ID and input. A different payload or target using that ID returns an operation conflict. The UTF-16LE codec lives inside the adapter. API replay snapshots encode deterministic JSON, including escaped lone surrogates, and store it as UTF-16LE bytes.

The request deadline uses a monotonic clock. Before the mutation reaches its COMMIT boundary, HTTP deadline expiry returns `504 operation_timeout`; the adapter will prevent commit. At the COMMIT boundary the request is marked irreversible, so deadline expiry or a database transport failure returns `503 commit_unknown`. Retry ambiguous outcomes and lost responses with the original operation ID, method, target and payload. Pre-COMMIT cancellation discards or rolls back the transaction; cancellation of a running SQL statement can take until its database timeout. Shutdown closes HTTP first, including forced closure after the grace period, then drains the pool.

`GET /api/v1/health` is HTTP liveness. `GET /api/v1/ready` returns 200 only if PostgreSQL confirms compatible storage within its bounded probe. It returns 503 with storage `disabled` in the base configuration, or `unavailable` when persistent storage cannot be verified. The persistent Compose health check uses readiness. Startup requires the app-role metadata probe to match all bundled Flyway migration versions and checksums, core storage column types and the expected account policies. V3 provides the read-only compatibility functions; the app role cannot read or alter the history table and startup never applies migrations.

Run `npm run test:postgres` as a mandatory 005 acceptance check alongside the ordinary regressions. It copies only the required tracked-style source inputs into a disposable workspace and generates fresh synthetic credentials. Use the existing 009 milestone for the final R-008 release suite. The initializer checks for common synchronized paths, enforces private POSIX directory modes or Windows ACLs for the operator and SYSTEM, and verifies the result. A POSIX credential file is readable inside the private directory so the service UID can read its bind mount. Run setup in a nonsynchronized, operator-controlled workspace before Compose.

GREV-006 remains scheduled for 006/007. Define bounded conversation reads and pagination before integrating long histories, then measure realistic payloads, same-contact contention and replay lookups. GREV-007 verifies restored role, database/schema grants and RLS now; complete operational recovery in 008.

The diagnostic runner verifies real HTTP and PostgreSQL operations. The two ambiguous-COMMIT cases inject a driver-level error before sending COMMIT and after a real successful COMMIT. They model the two outcomes without reproducing a network partition. See [STATUS.md](../STATUS.md) for measurements and review evidence.
