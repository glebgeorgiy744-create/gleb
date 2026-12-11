import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanSyntheticProject, expiredFailures } from '../diagnostics/synthetic-retention.mjs';

const project = 'gleb-006-fixt01';
const db = `${project}-db-1`;
const volume = `${project}_postgres-data`;
const network = `${project}_database`;
const image = `${project}-app:latest`;
const labels = { 'com.docker.compose.project': project, 'com.docker.compose.volume': 'postgres-data' };

function fixture({ running = false, foreign = false } = {}) {
  const removed = [];
  function docker(kind, action, ...args) {
    if (action === 'rm') {
      removed.push([kind, ...args]);
      return '';
    }
    if (kind === 'ps') return args.includes(`volume=${volume}`) && foreign ? 'unrelated-db' : db;
    if (action === 'ls') return { network, volume, image: image + ' sha256:fixture' }[kind];
    if (action !== 'inspect') throw new Error('Unexpected fixture command');
    return JSON.stringify({
      container: { Config: { Labels: labels }, State: { Status: running ? 'running' : 'exited' } },
      network: { Labels: labels, Containers: {} },
      volume: { Labels: labels },
      image: { Config: { Labels: labels }, Id: 'sha256:fixture' },
    }[kind]);
  }
  return { docker, removed };
}

test('successful cleanup removes only the owned resources in dependency order', () => {
  const { docker, removed } = fixture();
  cleanSyntheticProject(project, docker);
  assert.deepEqual(removed, [['container', db], ['network', network], ['volume', volume], ['image', image]]);
});

test('active interrupted runs, shared volumes and acceptance names are protected', () => {
  for (const options of [{ running: true }, { foreign: true }]) {
    const { docker, removed } = fixture(options);
    assert.throws(() => cleanSyntheticProject(project, docker));
    assert.deepEqual(removed, []);
  }
  assert.throws(() => cleanSyntheticProject('gleb-006-retest-e6bd94ad', () => assert.fail()));
});

test('retain two recent failed or interrupted runs for seven days and keep pinned evidence', () => {
  const day = 86_400_000;
  const now = 10 * day;
  const records = [
    { project: 'latest', result: 'failed', ended: now },
    { project: 'interrupt', result: 'interrupted', ended: now - day },
    { project: 'third', result: 'failed', ended: now - 2 * day },
    { project: 'pinned', result: 'failed', ended: 0, pinned: true },
    { project: 'active', result: 'running' },
  ];
  assert.deepEqual(expiredFailures(records, now).map(item => item.project), ['third']);
  assert.deepEqual(expiredFailures(records.slice(1, 2), 17 * day).map(item => item.project), ['interrupt']);
});
