# Historical Compose smoke checks (005C)

Use WSL 3.0.5 in WSL 2 mode and Docker Desktop 4.102.0 on Windows.
Run the following from the repository root with Node 26.15.0:

```powershell
node infra/init-local-secrets.mjs
docker compose -p gleb-005c-smoke -f compose.yaml config --quiet
docker compose -p gleb-005c-smoke -f compose.yaml pull db
docker compose -p gleb-005c-smoke -f compose.yaml up --build --wait
curl.exe --fail http://127.0.0.1:41738/
docker compose -p gleb-005c-smoke -f compose.yaml ps
```

Verify the app binding in `docker compose -p gleb-005c-smoke -f compose.yaml ps` is `127.0.0.1:41738` and
the database has no host port mapping. Confirm the three roles and their privileges:

```powershell
docker compose -p gleb-005c-smoke -f compose.yaml exec -T db psql -U postgres -d gleb -c "SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls FROM pg_roles WHERE rolname IN ('postgres','gleb_migrator','gleb_app') ORDER BY rolname"
docker compose -p gleb-005c-smoke -f compose.yaml exec -T db psql -U postgres -d gleb -c "SELECT has_schema_privilege('gleb_migrator','gleb','CREATE') AS migrator_create, has_schema_privilege('gleb_app','gleb','USAGE') AS app_usage, has_schema_privilege('gleb_app','gleb','CREATE') AS app_create"
```

Expect all four role flags to be false for both non-admin roles. Expect the
schema check to return true, true, false. Repeat after stopping and resuming
the stack to check that the initialized volume is reused.

The base Compose application serves HTTP for smoke checks with editing disabled. PostgreSQL runs on its own
internal network and initializes the administrator, migration and application
roles on first boot. Keep the ignored `.gleb-local` credentials with their
volume. Regenerating a file does not rotate a password in an initialized database.
Use synthetic data and a fresh browser profile for these checks.

Use `docker compose -p gleb-005c-smoke -f compose.yaml stop` for graceful shutdown and `docker compose -p gleb-005c-smoke -f compose.yaml up --wait`
to resume. On failure, inspect `docker compose -p gleb-005c-smoke -f compose.yaml ps -a` and local service logs.
PostgreSQL initialization scripts run only on an empty data directory. For a
failed initial bootstrap, stop that Compose project and retry with a fresh
synthetic project name using `docker compose -p gleb-005c-retry -f compose.yaml up --build --wait`.
Stop the first project before retrying to release port 41738. Retain the original
volume for diagnosis. Keep Flyway selection and application migrations gated
as recorded in [the historical task](TASK-HISTORY.md#005c-environment-setup-plan).
