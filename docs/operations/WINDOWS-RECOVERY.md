# Windows reinstall recovery

Feature development is paused. The owner chose a clean rebuild and confirmed there is no Gleb or Legacy user data to carry forward. The synthetic drill covers PostgreSQL volume restoration. The 008 operational restore gate remains open.

## Clean development after reinstall

1. Copy the checked portable package to encrypted storage on a different physical device and verify its SHA-256 manifest there. Restore the Git bundle into an empty workspace and check out `work/006`. Verify refs and stash. Restore the three historical SQLite files separately as untracked evidence.
2. Install Git, Docker Desktop with WSL 2, and the versions recorded in the portable inventory. Confirm port 41738 is free. Confirm this is a fresh development host and that neither `gleb-storage_postgres-data` nor the development credential files are present. If either is present, identify it before proceeding.
3. Use a new dedicated synthetic browser profile. Leave historical browser journals, exports, credentials and volume archives separate from the fresh database. From `C:\Projects\Gleb\app` in PowerShell, initialize only the new environment:

   ```powershell
   node infra/init-local-secrets.mjs
   docker compose -p gleb-storage -f compose.yaml -f compose.migrations.yaml run --rm migrate
   docker compose up -d --wait
   docker compose ps
   curl.exe -fsS http://127.0.0.1:41738/api/v1/ready
   ```

   Check each exit code. Confirm the app is on IPv4 loopback, PostgreSQL has no published host port, and readiness returns HTTP 200 with `storage: available`. Open the new synthetic profile only after readiness passes. Subsequent startups and stops use [standard Compose commands](COMPOSE.md#routine-start-readiness-stop-and-restart).
4. Resume with [evaluation of reusable solutions for REV-01–03 and UI-005](../acceptance/ISSUE-1-REVIEW.md#next-task-after-environment-recovery). Fresh initialization is an environment check. Synthetic migration verification, product acceptance, 008 recovery and later release gates still apply.

## Minimum portable set

- Preserve the private Git branch and accepted refs, the verified recovery package, and the stash as a local Git bundle or verified repository copy if the stash itself must survive. Keep the three historical SQLite files, review archive index and ZIPs, final Docker manifests, and linked run evidence. Keep this material on storage that survives the reinstall. Verify copied hashes and test that the recovery package can be opened.
- Leave original Legacy artifacts undisturbed. Their original HTML, origin, browser profile and any owner export are only required for exact historical replay or a future separately approved user-data recovery. The tracked reference HTML remains in Git. Synthetic migration verification still applies.
- The two acceptance volume archives and Compose snapshots are evidence. For an exact historical replay, separately preserve the matching credential files and full dedicated browser profile, with the browser closed. Preserve the project name and origin. Resume at most one project on 41738 at a time. The unresolved retest profile limits exact replay of that browser state and does not block a clean rebuild.
- Keep the existing 006 predecessor and crash investigation archives as evidence, with corresponding configurations and known credential locations. Historical reference projects can be reproduced from pinned source and evidence. The 23 reconciled diagnostic volumes have no known exact-state dependency and are excluded from the clean rebuild. Unknown or unrelated resources remain outside deletion authority.
- Pinned images and build cache can be reconstructed from their recorded references and source. If an acceptance app image cannot be rebuilt from its preserved snapshot or registry access will be unavailable, export that specific image as part of the backup. Protect volume archives, credential files, and browser profiles as private backup material.

## Backup and restore order

1. Record each approved project's exact name, database volume, PostgreSQL image digest, Compose files, source revision, credential locations, and browser origin. Verify the database container's actual mount against the recorded volume. Keep the archive and checksum in an owner-controlled location outside the reinstall target.
2. With the owner's approval, gracefully stop the selected app and database. Confirm no running container mounts the database volume. Use a disposable helper with the pinned PostgreSQL image, networking disabled, and only the named volume mounted read-only. Create a tar archive of the volume root with numeric ownership and permissions preserved. On Windows, bind an existing absolute backup directory to `/archive`.

   ```powershell
   docker run --name <backup-helper> --network none --user 0:0 --entrypoint tar --mount "type=volume,source=<verified-volume>,target=/volume,readonly" --mount "type=bind,source=<backup-directory>,target=/archive" <pinned-postgres-image> -cpf /archive/postgres.tar -C /volume .
   Get-FileHash -Algorithm SHA256 <backup-directory>\postgres.tar
   ```

3. After reinstall, install the pinned runtime and restore the project snapshot and its original credentials to their canonical paths. Reapply private Windows ACLs for the new operator SID and SYSTEM. Confirm all three files exist before startup. Do not generate replacements for restored passwords. Verify the archive hash before extraction.
4. Create an empty, explicitly named target volume. For routine Compose recovery use the intended project name and the labels below. First confirm the target volume name is absent, since Docker can silently reuse an existing volume.

   ```powershell
   docker volume create --label "com.docker.compose.project=<project>" --label "com.docker.compose.volume=postgres-data" <empty-target-volume>
   docker run --name <restore-helper> --network none --user 0:0 --entrypoint tar --mount "type=volume,source=<empty-target-volume>,target=/volume" --mount "type=bind,source=<backup-directory>,target=/archive,readonly" <pinned-postgres-image> -xpf /archive/postgres.tar -C /volume .
   ```

5. Start with the same PostgreSQL major version and pinned image digest. Use the existing project's Compose configuration and verify its volume binding before exposing the app on loopback. Do not run first-time migration or initialization against the physical restore. Follow the [storage startup procedure](COMPOSE.md#routine-start-readiness-stop-and-restart) and require HTTP 200 with `storage: available`. Verify expected state and graceful stop/restart. Keep the original archive until recovery is accepted.

The helper commands leave exited containers for inspection. Dispose of them only within an explicitly authorized cleanup scope.
