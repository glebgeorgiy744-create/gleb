import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const initializer = process.argv[2] ?? new URL('../../infra/init-local-secrets.mjs', import.meta.url);
const fixture = await mkdtemp(join(tmpdir(), 'gleb-secret-paths-'));
const windows = process.platform === 'win32';
const targets = { outside: join(fixture, 'outside') };
await mkdir(targets.outside);
await writeFile(join(targets.outside, 'sentinel'), 'synthetic fixture');

async function workspace(label) {
  const root = join(fixture, 'workspace-' + label);
  const script = join(root, 'infra', 'init.mjs');
  await mkdir(join(root, 'infra'), { recursive: true });
  await copyFile(initializer, script);
  return { root, script, directory: join(root, '.gleb-local') };
}

function rejected(script) {
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /Unexpected secret path type|Secret path escapes|Reparse point rejected/);
}

for (const label of ['inside', 'outside']) {
  const { root, script, directory } = await workspace(label);
  const target = label === 'inside' ? join(root, 'decoy') : targets.outside;
  if (label === 'inside') {
    await mkdir(target);
    await writeFile(join(target, 'sentinel'), 'synthetic fixture');
  }
  await symlink(target, directory, windows ? 'junction' : 'dir');
  rejected(script);
  assert.deepEqual(await readdir(target), ['sentinel']);
  assert.equal(await readFile(join(target, 'sentinel'), 'utf8'), 'synthetic fixture');
}
if (!windows) {
  const { script, directory } = await workspace('symlink-file');
  await mkdir(directory, { mode: 0o700 });
  await symlink(join(targets.outside, 'sentinel'), join(directory, 'db-admin'));
  rejected(script);
  assert.equal(await readFile(join(targets.outside, 'sentinel'), 'utf8'), 'synthetic fixture');
}
console.log('GREV-009', windows ? 'Windows junctions' : 'POSIX directory and file symlinks', 'rejected; decoy targets unchanged.');
