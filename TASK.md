# Current task — GLEB-04-005E schema and migrations

The owner authorized local revision 1.5.0 synchronization and preparation of the 005C environment setup plan. The synchronization is complete. See [STATUS.md](STATUS.md) for evidence.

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

The owner reported technical acceptance of 005D. The four accepted 005D files are staged separately for a local commit. The 005E working-tree changes implement the SQL schema, account ownership, RLS and Flyway migrations. See docs/POSTGRESQL-SCHEMA.md and STATUS.md for the model, verification commands and evidence. Keep 005F application storage and 005G independent review gated. No commit was authorized by the request to prepare the 005D commit.
