import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startSyntheticRun } from './synthetic-retention.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const docker = process.argv[2] ?? 'docker';
assert.equal(process.version, 'v26.15.0', 'Use the pinned Node runtime for PostgreSQL acceptance.');
await mkdir(resolve(root, '.tmp'), { recursive: true });
const copy = await mkdtemp(resolve(root, '.tmp', 'postgres-accept-'));
const files = ['.dockerignore', 'Dockerfile', 'compose.yaml', 'compose.migrations.yaml', 'compose.storage.yaml',
  'package.json', 'package-lock.json', 'src', 'public', 'db/migrations', 'infra/init-local-secrets.mjs',
  'infra/init-roles.sql', 'infra/probe-005c.mjs',
  'tests/diagnostics/postgres-005d.mjs', 'tests/diagnostics/postgres-005e.sql', 'tests/diagnostics/postgres-005f.mjs',
  'tests/diagnostics/postgres-isolation-005g.sql', 'tests/diagnostics/secret-paths-005g.mjs',
  'tests/diagnostics/synthetic-retention.mjs',
  ...['005d','005e','005f'].map(stage => 'tests/diagnostics/run-postgres-' + stage + '.mjs')];
for (const path of files) {
  const dst = resolve(copy, path);
  await mkdir(resolve(dst, '..'), { recursive: true });
  await cp(resolve(root, path), dst, { recursive: true, errorOnExist: true, force: false });
}
const run = (...args) => execFileSync(docker, args, { cwd: copy, stdio: finishRun.stdio });
const get = (...args) => execFileSync(docker, args, { cwd: copy, encoding: 'utf8' }).trim();
const node = (...args) => execFileSync(process.execPath, args, { cwd: copy, stdio: 'inherit' });
const project = 'gleb-005c-' + copy.slice(-6).toLowerCase();
const compose = ['compose', '-p', project, '-f', 'compose.yaml'];
const finishRun = startSyntheticRun({ root, project, docker });
let passed = false;
let failure;
finishRun.log('Synthetic acceptance copy:', copy);
node('infra/init-local-secrets.mjs');
node('tests/diagnostics/secret-paths-005g.mjs');
try {
  run(...compose, 'up', '--build', '--wait');
  const app = get(...compose, 'ps', '-q', 'app');
  const db = get(...compose, 'ps', '-q', 'db');
  assert.equal(get('inspect', '--format', '{{json .HostConfig.PortBindings}}', app), '{"41738/tcp":[{"HostIp":"127.0.0.1","HostPort":"41738"}]}');
  assert.equal(get('inspect', '--format', '{{len .HostConfig.PortBindings}}', db), '0');
  assert.equal(get('network', 'inspect', '--format', '{{.Internal}}', project + '_database'), 'true');
  for (const id of [app, db]) {
    assert.equal(get('inspect', '--format', '{{.HostConfig.Privileged}}', id), 'false');
    assert.doesNotMatch(get('inspect', '--format', '{{range .Mounts}}{{println .Destination}}{{end}}', id), /docker\.sock/);
  }
  const health = 'http://127.0.0.1:41738/api/v1/';
  assert.equal((await fetch(health + 'health')).status, 200);
  const disabled = await fetch(health + 'ready');
  assert.equal(disabled.status, 503);
  assert.equal((await disabled.json()).storage, 'disabled');
  run('run', '--rm', '--network', project + '_database',
    '--mount', 'type=bind,source=' + resolve(copy, 'infra/probe-005c.mjs') + ',target=/app/probe.mjs,readonly',
    '--mount', 'type=bind,source=' + resolve(copy, '.gleb-local/db-app') + ',target=/run/secrets/db_app,readonly',
    project + '-app', 'node', '/app/probe.mjs');
  run('run', '--rm', '--network', 'none',
    '--mount', 'type=bind,source=' + resolve(copy, 'infra/init-local-secrets.mjs') + ',target=/app/init.mjs,readonly',
    project + '-app', 'sh', '-ec', `mkdir -p /tmp/synthetic/infra /tmp/synthetic/.gleb-local
      chmod 755 /tmp/synthetic/.gleb-local
      cp /app/init.mjs /tmp/synthetic/infra/init.mjs
      node /tmp/synthetic/infra/init.mjs
      test "$(stat -c %a /tmp/synthetic/.gleb-local)" = 700
      test "$(stat -c %a /tmp/synthetic/.gleb-local/db-app)" = 644`);
  run('run', '--rm', '--network', 'none',
    '--mount', 'type=bind,source=' + resolve(copy, 'infra/init-local-secrets.mjs') + ',target=/app/init.mjs,readonly',
    '--mount', 'type=bind,source=' + resolve(copy, 'tests/diagnostics/secret-paths-005g.mjs') + ',target=/app/secret-test.mjs,readonly',
    project + '-app', 'node', '/app/secret-test.mjs', '/app/init.mjs');
  finishRun.log('005C storage-disabled readiness, container boundaries, app role and POSIX secret modes passed.');
  passed = true;
} catch (error) {
  failure = error;
  throw error;
} finally {
  const stopped = spawnSync(docker, [...compose, 'stop'], { cwd: copy, stdio: finishRun.stdio });
  finishRun(passed && stopped.status === 0, failure);
  if (stopped.status !== 0) throw Error('Could not stop synthetic 005C services.');
}
for (const stage of ['005d','005e','005f']) {
  node('tests/diagnostics/run-postgres-' + stage + '.mjs', docker);
  console.log(stage + ' exit 0');
}
