# Current task — documentation 1.5.0 and GLEB-04-005C planning

The owner authorized local revision 1.5.0 synchronization and preparation of the 005C environment setup plan. The synchronization is complete. See [STATUS.md](STATUS.md) for evidence.

The owner accepted the read-only workspace hygiene audit and authorized a local copy of the repository and review archives outside OneDrive. The owner authorized final workspace organization. Use C:\Projects\Gleb\app as the working repository and C:\Projects\Gleb\review for review archives. Both copies have been verified. Preserve the previous copies until separate cleanup approval.

Preserve the original OneDrive repository and prototype HTML at their existing paths until legacy data migration is verified. Keep the 005B documentation handoff and all release gates and R, SREV and DEF obligations.

Pending maintenance: after separate authorization, clean up successful Playwright run directories automatically, retain failed-run artifacts for diagnosis with a defined retention period, and verify handling of interrupted runs. Existing TEMP artifacts remain in place.

GLEB-04-005C and any installation, infrastructure startup, configuration change, commit or external upload require separate authorization. See [STATUS.md](STATUS.md) and [ROADMAP §1.2](docs/ROADMAP.md#12-пересмотренный-план-gleb-04-005).

## 005C environment setup plan

Execution requires separate owner approval.

1. Confirm virtualization, SLAT, hypervisor readiness, WSL 2 prerequisites, host resources and required privileges. Agree on the Windows/WSL 2 and Docker setup, including any reboots, before provisioning. Stop at failed prerequisites or changes outside the approved setup.
2. Verify WSL 2, the Docker engine, Compose and a disposable Linux container. Pin Node.js 26 and PostgreSQL 18 image tags and digests, verify the pg driver on Node 26, and assess PostgreSQL 18 compatibility and free-edition limits before selecting Flyway Community.
3. Validate Compose with synthetic data and a disposable database. Bind the app to host loopback, keep PostgreSQL internal, and separate admin, migration and least-privilege app roles. Verify privileges, restart and readiness behavior. Run isolated compatibility probes for pooled account-context isolation and exact UTF-16LE BYTEA round trips. Follow ROADMAP and TESTING for later schema, RLS and application checks.
4. Record commands, versions, exit codes, blockers and compatibility decisions in STATUS.md. Obtain 005C acceptance before advancing to storage implementation. Preserve independent review and release gates.

This documentation task excludes installations, configuration, infrastructure startup, cleanup, application changes, commits and external transfers.
