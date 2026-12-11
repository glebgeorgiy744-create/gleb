# Docker Compose operations

## Development startup on Windows

Run from `C:\Projects\Gleb\app` in PowerShell with Docker Desktop running. Standard Compose discovery loads `compose.override.yaml`, selecting `gleb-storage`, PostgreSQL editing and the existing `gleb-storage_postgres-data` volume. The loopback port is 41738. If another project owns that port, leave it in place. Explicit `-f` arguments are reserved for bootstrap, diagnostics and the separate acceptance snapshots.

### First-time initialization

Check that `docker volume ls --filter name=gleb-storage_postgres-data` lists no development volume. Check the three credential file paths under `.gleb-local` without opening the files. If all three exist, reuse them. If none exists, run the initializer once with Node.js 26.15.0. If only some exist, stop and restore the matching credential set. Keep initialization and Flyway separate from routine startup.

```powershell
# Only when all three credential files are absent:
node infra/init-local-secrets.mjs
# For a new development volume with its credential files in place:
docker compose -p gleb-storage -f compose.yaml -f compose.migrations.yaml run --rm migrate
```

Check the migration exit code before starting the app. The explicit bootstrap configuration creates the development volume. Routine Compose treats it as an existing external volume. For a bootstrap error or schema mismatch, preserve the volume and credentials and diagnose before retrying. Any later migration is a separately reviewed operation.

### Routine start, readiness, stop and restart

```powershell
docker compose up -d --wait
docker compose ps
curl.exe -fsS http://127.0.0.1:41738/api/v1/ready
docker compose logs
```

Open the app only after confirming the responding service belongs to `gleb-storage` and reports HTTP 200 with `storage: available`. Use `docker compose stop` to stop without removing data. Use `docker compose restart` to restart the existing services, then repeat the readiness check. The app has a bounded restart policy to tolerate a temporary PostgreSQL startup delay. When intentionally rebuilding the development image, run `docker compose up --build -d --wait`.

### Live diagnostic verification without disturbing acceptance

Run the normal pinned suite on port 41738 when it is available. While the owner retest occupies 41738, prepare a separate local clone of the checked `work/006` commit with no copied credentials, browser profiles, or Docker volumes. In that clone only, replace the literal `41738` with `41741` in `compose.yaml`, `compose.storage.yaml`, `src/server/server.ts`, and the HTTP diagnostic files `tests/diagnostics/accept-postgres.mjs`, `tests/diagnostics/run-postgres-005f.mjs`, `tests/diagnostics/postgres-005f.mjs` and `tests/diagnostics/run-postgres-006.mjs`. Change both internal and external references to preserve the strict Host and Origin checks. Confirm the diff contains only these substitutions, that 41741 is free, and that resolved Compose configuration publishes only IPv4 loopback with no database port. Keep the port substitution out of the verified branch.

Use the pinned Node version, installed locked dependencies and the pinned Playwright Chromium in the separate clone. Run `npm run test:postgres`, then `node tests/diagnostics/run-postgres-006.mjs`. Check the result ledger and transcript hash under the clone's `.tmp/synthetic-retention` before checking Docker for the exact run project. Successful runs should leave evidence and remove owned disposable resources. For interruption verification, interrupt only an identified synthetic process, retain its transcript and project, and verify a later run marks it interrupted. If Docker still shows active resources for the interrupted project, retain them for inspection. Check both acceptance projects' container states and volume bindings before and after the exercise. This alternate-port procedure is for retention verification and does not replace the pinned release checks.
