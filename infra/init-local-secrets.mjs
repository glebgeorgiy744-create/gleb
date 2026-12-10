import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const directory = new URL('../.gleb-local/', import.meta.url);
await mkdir(directory, { recursive: true, mode: 0o700 });
for (const name of ['db-admin', 'db-migrator', 'db-app']) {
  try {
    await writeFile(new URL(name, directory), randomBytes(32).toString('hex'), {
      flag: 'wx',
      // The directory is private on POSIX. The mounted file must be readable by postgres.
      mode: 0o644,
    });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
