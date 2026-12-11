import { startSyntheticRun } from './synthetic-retention.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
const docker = process.argv[2] ?? 'docker';
const project = 'gleb-005d-' + randomUUID().slice(0, 8);
const finishRun = startSyntheticRun({ root, project, docker });
let passed = false;
let failure;
const compose = ['compose', '-p', project, '-f', 'compose.yaml'];
const crash = project + '-crash';
const image = project + '-app';
const bind = (source, target) => ['--mount', 'type=bind,source=' + root + '/' + source + ',target=' + target + ',readonly'];
const mounts = [
  '--network', project + '_database',
  ...bind('tests/diagnostics/postgres-005d.mjs', '/app/diagnostic.mjs'),
  ...bind('.gleb-local/db-app', '/run/secrets/db_app'),
  ...bind('.gleb-local/db-migrator', '/run/secrets/db_migrator'),
];
const run = (...args) => execFileSync(docker, args, { cwd: root, stdio: finishRun.stdio });
const get = (...args) => execFileSync(docker, args, { cwd: root, encoding: 'utf8' }).trim();
const probe = ['node', '/app/diagnostic.mjs'];

finishRun.log('Synthetic project:', project);
execFileSync(process.execPath, ['infra/init-local-secrets.mjs'], { cwd: root, stdio: finishRun.stdio });
try {
  run(...compose, 'build', 'app');
  run(...compose, 'up', '-d', '--wait', 'db');
  const db = get(...compose, 'ps', '-q', 'db');
  const volume = get('inspect', '--format', '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql"}}{{.Name}}{{end}}{{end}}', db);
  assert.equal(volume, project + '_postgres-data');
  assert.equal(get('inspect', '--format', '{{len .HostConfig.PortBindings}}', db), '0');
  assert.equal(get('network', 'inspect', '--format', '{{.Internal}}', project + '_database'), 'true');
  run('run', '--rm', ...mounts, image, ...probe, 'exercise');
  run('run', '-d', '--name', crash, '--label', 'com.docker.compose.project=' + project,
    ...mounts, image, ...probe, 'crash-ready');
  const deadline = performance.now() + 10000;
  while (!get('logs', crash).split(/\r?\n/).includes('005D_CRASH_READY')) {
    assert.ok(performance.now() < deadline, 'Crash probe did not reach transaction barrier');
    await setTimeout(150);
  }
  run('kill', '--signal', 'KILL', db);
  assert.equal(get('inspect', '--format', '{{.State.ExitCode}}', db), '137');
  assert.equal(get('wait', crash), '0');
  run('logs', crash);
  run(...compose, 'up', '-d', '--wait', 'db');
  run('run', '--rm', ...mounts, image, ...probe, 'verify');
  run(...compose, 'stop', 'db');
  run(...compose, 'up', '-d', '--force-recreate', '--wait', 'db');
  run('run', '--rm', ...mounts, image, ...probe, 'verify');
  finishRun.log('005D diagnostics passed after SIGKILL recovery and clean container recreation.');
  passed = true;
} catch (error) {
  failure = error;
  throw error;
} finally {
  const stopped = spawnSync(docker, [...compose, 'stop', 'db'], { cwd: root, stdio: finishRun.stdio });
  if (stopped.status !== 0) {
    console.error('Failed to stop synthetic project:', project);
    process.exitCode = 1;
  }
  finishRun(passed && stopped.status === 0, failure);
}
