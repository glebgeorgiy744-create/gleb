import { startSyntheticRun } from './synthetic-retention.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const docker = process.argv[2] ?? 'docker';
const project = 'gleb-005f-' + randomUUID().slice(0, 8);
const finishRun = startSyntheticRun({ root, project, docker });
let passed = false;
let failure;
const compose = ['compose', '-p', project, '-f', 'compose.yaml', '-f', 'compose.migrations.yaml', '-f', 'compose.storage.yaml'];
const run = (...args) => execFileSync(docker, args, { cwd: root, stdio: finishRun.stdio });
const get = (...args) => execFileSync(docker, args, { cwd: root, encoding: 'utf8' }).trim();
const sql = input => execFileSync(docker, [...compose, 'exec', '-T', 'db', 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'gleb'],
  { cwd: root, input, stdio: ['pipe', ...finishRun.stdio.slice(1)] });
const account = '00000000-0000-4000-8000-000000000001';
const runProbe = (...args) => run('run', '--rm', '--network', project + '_database',
  '--mount', 'type=bind,source=' + resolve(root, 'tests/diagnostics/postgres-005f.mjs') + ',target=/app/check.mjs,readonly',
  '--mount', 'type=bind,source=' + resolve(root, '.gleb-local/db-app') + ',target=/run/secrets/db_app,readonly',
  project + '-app', 'node', '/app/check.mjs', ...args);

finishRun.log('Synthetic project:', project);
execFileSync(process.execPath, ['infra/init-local-secrets.mjs'], { cwd: root, stdio: finishRun.stdio });
try {
  run(...compose, 'up', '--build', '-d', '--wait', 'db');
  run(...compose, 'build', 'app');
  function rejectStartup(label) {
    const failed = spawnSync(docker, [...compose, 'run', '--rm', '--no-deps', 'app'],
      { cwd: root, encoding: 'utf8', timeout: 12000 });
    assert.equal(failed.status, 1, failed.stdout + failed.stderr);
    assert.match(failed.stderr, /Gleb could not start/);
    finishRun.log('Rejected incompatible startup:', label);
  }
  rejectStartup('unmigrated');
  run(...compose, 'run', '--rm', 'migrate');
  sql("UPDATE gleb.flyway_schema_history SET checksum=checksum # 1 WHERE version='2';");
  rejectStartup('checksum mismatch');
  sql(`UPDATE gleb.flyway_schema_history SET checksum=checksum # 1 WHERE version='2';
    INSERT INTO gleb.flyway_schema_history (installed_rank,version,description,type,script,checksum,installed_by,execution_time,success)
    VALUES (999,'999','ahead','SQL','V999__ahead.sql',1,'synthetic',1,true);`);
  rejectStartup('ahead version');
  sql("DELETE FROM gleb.flyway_schema_history WHERE version='999'; ALTER TABLE gleb.contacts DISABLE ROW LEVEL SECURITY;");
  rejectStartup('RLS drift');
  sql('ALTER TABLE gleb.contacts ENABLE ROW LEVEL SECURITY;');
  sql(`INSERT INTO gleb.accounts VALUES ('00000000-0000-4000-8000-000000000002');
    INSERT INTO gleb.contacts (account_id,contact_id,name) VALUES
    ('${account}','00000000-0000-4000-8000-000000000011',decode('4100','hex')),
    ('${account}','00000000-0000-4000-8000-000000000012',decode('4200','hex')),
    ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000011',decode('4300','hex'));`);
  run(...compose, 'up', '-d', '--wait', 'app');
  runProbe();
  const app = get(...compose, 'ps', '-q', 'app');
  run(...compose, 'stop', 'app');
  assert.equal(get('inspect', '--format', '{{.State.ExitCode}}', app), '0');
  run(...compose, 'up', '-d', '--wait', 'app');
  runProbe('reopen');
  const endpoint = 'http://127.0.0.1:41738/api/v1/';
  assert.equal((await fetch(endpoint + 'ready')).status, 200);
  for (const [label, apply, restore] of [
    ['revoked contact SELECT', 'REVOKE SELECT ON gleb.contacts FROM gleb_app', 'GRANT SELECT ON gleb.contacts TO gleb_app'],
    ['revoked ledger INSERT', 'REVOKE INSERT ON gleb.operations FROM gleb_app', 'GRANT INSERT ON gleb.operations TO gleb_app'],
    ['revoked current_account_id EXECUTE',
      'REVOKE EXECUTE ON FUNCTION gleb.current_account_id() FROM gleb_app',
      'GRANT EXECUTE ON FUNCTION gleb.current_account_id() TO gleb_app'],
    ['BYPASSRLS enabled', 'ALTER ROLE gleb_app BYPASSRLS', 'ALTER ROLE gleb_app NOBYPASSRLS'],
    ['application owns table', 'ALTER TABLE gleb.contacts OWNER TO gleb_app', 'ALTER TABLE gleb.contacts OWNER TO gleb_migrator; GRANT SELECT, INSERT, UPDATE, DELETE ON gleb.contacts TO gleb_app'],
  ]) {
    sql(apply + ';');
    try {
      assert.equal((await fetch(endpoint + 'ready', { signal: AbortSignal.timeout(2200) })).status, 503, label);
      assert.equal((await fetch(endpoint + 'health')).status, 200, label);
      rejectStartup(label);
    } finally { sql(restore + ';'); }
    assert.equal((await fetch(endpoint + 'ready')).status, 200, label);
  }
  run(...compose, 'restart', 'app');
  run(...compose, 'up', '-d', '--wait', 'app');
  assert.equal((await fetch(endpoint + 'ready')).status, 200);
  finishRun.log('GREV-002 effective privileges, non-ownership, non-BYPASSRLS, startup refusal and recovery passed.');
  run(...compose, 'stop', 'db');
  const unavailable = await fetch(endpoint + 'ready', { signal: AbortSignal.timeout(2200) });
  assert.equal(unavailable.status, 503);
  assert.equal((await fetch(endpoint + 'health')).status, 200);
  run(...compose, 'up', '-d', '--wait', 'db');
  assert.equal((await fetch(endpoint + 'ready')).status, 200);
  finishRun.log('Storage readiness failed within its bound during outage and recovered while liveness stayed up.');
  sql(`INSERT INTO gleb.contacts (account_id, contact_id, name)
    SELECT '${account}', ('10000000-0000-4000-8000-' || lpad(i::text,12,'0'))::uuid, decode('4100','hex')
    FROM generate_series(1,100) i;
    INSERT INTO gleb.messages
    SELECT c.account_id,c.contact_id,gen_random_uuid(),s,decode('7500','hex'),decode('4100','hex'),0
    FROM gleb.contacts c CROSS JOIN generate_series(1,1000) s
    WHERE c.contact_id::text LIKE '10000000-%'; `);
  runProbe('workload');
  passed = true;
} catch (error) {
  failure = error;
  throw error;
} finally {
  const stopped = spawnSync(docker, [...compose, 'stop', 'app', 'db'], { cwd: root, stdio: finishRun.stdio });
  if (stopped.status !== 0) process.exitCode = 1;
  finishRun(passed && stopped.status === 0, failure);
}
