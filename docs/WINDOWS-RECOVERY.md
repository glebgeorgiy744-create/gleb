# Windows reinstall recovery

Feature development is paused. This procedure prepares an operator-controlled backup and restore. The owner performs the backup of Legacy and any real data. The synthetic drill covers PostgreSQL volume restoration. The 008 operational restore gate remains open.

## Minimum portable set

- Preserve the private Git branch and accepted refs, the verified recovery package, and the stash as a local Git bundle or verified repository copy if the stash itself must survive. Keep the three historical SQLite files, review archive index and ZIPs, final Docker manifests, and linked run evidence. Keep this material on storage that survives the reinstall. Verify copied hashes and test that the recovery package can be opened.
- Preserve the original Legacy HTML, browser profile and exact origin, and the owner's existing exports and backups. Keep this set separate from synthetic profiles. Verify availability offline before reinstall. Do not rely on a Git checkout to restore browser data.
- For each of the two owner acceptance projects, preserve its PostgreSQL volume archive, the matching three credential files, Compose snapshot, migrations, project name, startup instructions, and the dedicated browser profile. With the browser closed, preserve its full profile at the intended restore path so its IndexedDB tests can resume using the same origin. The original owner and retest projects use the same port and must be resumed one at a time. Confirm the retest profile location before declaring this portable set complete.
- Keep any explicitly retained investigation volume with its matching configuration and credentials if the exact stored state is still required. Historical reference projects can be reproduced from pinned source and evidence once their owners release the retained state. Unclassified volumes stay on hold for a disposition decision before reinstall.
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

5. Start with the same PostgreSQL major version and pinned image digest. Use the existing project's Compose configuration and verify its volume binding before exposing the app on loopback. Do not run first-time migration or initialization against the physical restore. Follow the [storage startup procedure](POSTGRESQL-STORAGE.md#routine-start-readiness-stop-and-restart) and require HTTP 200 with `storage: available`. Verify expected state and graceful stop/restart. Keep the original archive until recovery is accepted.

The helper commands leave exited containers for inspection. Dispose of them only within an explicitly authorized cleanup scope.
