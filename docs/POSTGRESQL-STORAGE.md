# PostgreSQL application storage — GLEB-04-005F

The backend uses the [005E schema and ER diagram](POSTGRESQL-SCHEMA.md). This document records the accepted 005 storage contract. The 006 additions cover contact listing and creation, bounded conversation pages, drafts, profile text and settings. See [FRONTEND-006.md](FRONTEND-006.md) for their contracts. Photos remain device-local pending R-004. Legacy import remains in 007.

For preparing a Windows reinstall and restoring a retained Docker volume, see [Windows reinstall recovery](WINDOWS-RECOVERY.md).

## Development startup on Windows

Run from `C:\Projects\Gleb\app` in PowerShell with Docker Desktop running. Use the fixed development project `gleb-storage` and a dedicated synthetic browser profile. The editable app binds only to `127.0.0.1:41738`. If another project owns that port, stop here and leave it alone. The owner retest currently uses it. Its readiness response cannot verify the development project.

```powershell
Set-Location 'C:\Projects\Gleb\app'
$compose = @('compose','-p','gleb-storage','-f','compose.yaml','-f','compose.migrations.yaml','-f','compose.storage.yaml')
docker @compose config --quiet
docker ps --filter publish=41738 --format '{{.Names}} {{.Ports}}'
```

### First-time initialization

Use this only after confirming that `docker volume ls --filter label=com.docker.compose.project=gleb-storage` lists no development volume and the loopback port is free. Check the three credential file paths under `.gleb-local` without opening the files. If all three are present, reuse them. If none exists, run the initializer once. If only some exist, stop and restore the matching credential set before proceeding.

```powershell
# Only when all three credential files are absent:
node infra/init-local-secrets.mjs
# For the new development volume:
docker @compose run --rm migrate
docker @compose up --build -d --wait app
```

Check each exit code before continuing. On a bootstrap failure, stop the project and preserve its volume and credentials for diagnosis. An existing volume with a schema mismatch requires a separately reviewed migration. Routine startup never regenerates secrets or runs Flyway.

### Routine start, readiness, stop and restart

Confirm the named volume exists with the expected Compose project label, the three credential paths are present, and no other project owns port 41738. For application source changes, rebuild deliberately before starting. Routine startup uses the existing image and volume.

```powershell
docker volume inspect --format '{{json .Labels}}' gleb-storage_postgres-data
docker @compose up -d --wait --no-build --pull never app
docker @compose ps
curl.exe -fsS http://127.0.0.1:41738/api/v1/ready
```

Require successful Compose startup, the healthy `gleb-storage` app on loopback, and HTTP 200 with `storage: available` before opening the app. Stop with `docker @compose stop app db`. To restart, repeat routine startup with the same project and profile. On failure, check `docker @compose ps -a` and the local app logs. Preserve the named volume and matching credentials.

### Live diagnostic verification without disturbing acceptance

Run the normal pinned suite on port 41738 when it is available. While the owner retest occupies 41738, prepare a separate local clone of the checked `work/006` commit with no copied credentials, browser profiles, or Docker volumes. In that clone only, replace the literal `41738` with `41741` in `compose.yaml`, `compose.storage.yaml`, `src/server/server.ts`, and the three HTTP diagnostic entry points `accept-postgres.mjs`, `run-postgres-005f.mjs` and `run-postgres-006.mjs`. Change both internal and external references to preserve the strict Host and Origin checks. Confirm the diff contains only these substitutions, that 41741 is free, and that resolved Compose configuration publishes only IPv4 loopback with no database port. Keep the port substitution out of the verified branch.

Use the pinned Node version, installed locked dependencies and the pinned Playwright Chromium in the separate clone. Run `npm run test:postgres`, then `node tests/diagnostics/run-postgres-006.mjs`. Check the result ledger and transcript hash under the clone's `.tmp/synthetic-retention` before checking Docker for the exact run project. Successful runs should leave evidence and remove owned disposable resources. For interruption verification, interrupt only an identified synthetic process, retain its transcript and project, and verify a later run marks it interrupted. If Docker still shows active resources for the interrupted project, retain them for inspection. Check both acceptance projects' container states and volume bindings before and after the exercise. This alternate-port procedure is for retention verification and does not replace the pinned release checks.

The server selects the seeded local account. Client requests carry no account authority. Each adapter transaction uses one pooled connection with transaction-local account context. Ownership predicates and database RLS both apply. Conversation reads use one repeatable snapshot. Writes serialize an operation key before locking its target contact, so replays can return the original result before revision checks and concurrent message inserts allocate distinct sequence numbers. The immutable operation snapshot and its mutation commit together.

Persistent PATCH and POST require a caller-supplied operation ID. After a response loss or a `commit_unknown` error, resend the same method, target, ID and input. A different payload or target using that ID returns an operation conflict. The UTF-16LE codec lives inside the adapter. API replay snapshots encode deterministic JSON, including escaped lone surrogates, and store it as UTF-16LE bytes.

The request deadline uses a monotonic clock. Before the mutation reaches its COMMIT boundary, HTTP deadline expiry returns `504 operation_timeout`; the adapter will prevent commit. At the COMMIT boundary the request is marked irreversible, so deadline expiry or a database transport failure returns `503 commit_unknown`. Retry ambiguous outcomes and lost responses with the original operation ID, method, target and payload. Pre-COMMIT cancellation discards or rolls back the transaction; cancellation of a running SQL statement can take until its database timeout. Shutdown closes HTTP first, including forced closure after the grace period, then drains the pool.

`GET /api/v1/health` is HTTP liveness. `GET /api/v1/ready` returns 200 only if PostgreSQL confirms compatible storage within its bounded probe. It returns 503 with storage `disabled` in the base configuration, or `unavailable` when persistent storage cannot be verified. The persistent Compose health check uses readiness. Startup requires the app-role metadata probe to match all bundled Flyway migration versions and checksums, core storage column types and the expected account policies. V3 provides the read-only compatibility functions; the app role cannot read or alter the history table and startup never applies migrations.

Run `npm run test:postgres` as a mandatory 005 acceptance check alongside the ordinary regressions. It copies only the required tracked-style source inputs into a disposable workspace and generates fresh synthetic credentials. Use the existing 009 milestone for the final R-008 release suite. The initializer checks for common synchronized paths, enforces private POSIX directory modes or Windows ACLs for the operator and SYSTEM, and verifies the result. A POSIX credential file is readable inside the private directory so the service UID can read its bind mount. Run setup in a nonsynchronized, operator-controlled workspace before Compose.

GREV-006 remains scheduled for 006/007. Define bounded conversation reads and pagination before integrating long histories, then measure realistic payloads, same-contact contention and replay lookups. GREV-007 verifies restored role, database/schema grants and RLS now; complete operational recovery in 008.

The diagnostic runner verifies real HTTP and PostgreSQL operations. The two ambiguous-COMMIT cases inject a driver-level error before sending COMMIT and after a real successful COMMIT. They model the two outcomes without reproducing a network partition. See [STATUS.md](../STATUS.md) for measurements and review evidence.
