import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = fileURLToPath(new URL('../..', import.meta.url));
const docker = process.argv[2] ?? 'docker';
const project = 'gleb-005e-' + randomUUID().slice(0, 8);
const compose = ['compose', '-p', project];
const image = 'redgate/flyway:13.14.0@sha256:e0631903e07f70a9e4fa841919ff41770f67d78675180d913fc9c7c05d5f8edf';
const migrations = resolve(root, 'db/migrations');
const scratch = resolve(root, '.gleb-local', project);
const exec = promisify(execFile);

function command(args, { input, failure } = {}) {
  const result = spawnSync(docker, args, { cwd: root, encoding: 'utf8', input });
  if (result.error) throw result.error;
  assert.equal(result.status, failure ? 1 : 0, result.stdout + result.stderr);
  if (failure) assert.match(result.stdout + result.stderr, failure);
  return result.stdout.trim();
}

function flyway(location, ...actions) {
  return ['run', '--rm', '--network', project + '_database', '--user', '1000:1000',
    '--mount', 'type=bind,source=' + location + ',target=/migrations,readonly',
    '--mount', 'type=bind,source=' + resolve(root, '.gleb-local/db-migrator') + ',target=/run/secrets/db_migrator,readonly',
    '-e', 'FLYWAY_URL=jdbc:postgresql://db:5432/gleb',
    '-e', 'FLYWAY_USER=gleb_migrator', '-e', 'FLYWAY_DEFAULT_SCHEMA=gleb',
    '-e', 'FLYWAY_CLEAN_DISABLED=true', '-e', 'FLYWAY_REPORT_ENABLED=false',
    '-e', 'FLYWAY_PUBLISH_RESULT=false', '--entrypoint', 'sh', image,
    '-ec', 'export FLYWAY_PASSWORD="$(cat /run/secrets/db_migrator)"; exec /flyway/flyway "$@"', '--',
    '-locations=filesystem:/migrations', '-ignoreMigrationPatterns=', ...actions];
}

const admin = (sql, db = 'gleb') => command([
  ...compose, 'exec', '-T', 'db', 'psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', db,
], { input: sql });

console.log('Synthetic project:', project);
try {
  const init = spawnSync(process.execPath, ['infra/init-local-secrets.mjs'], { cwd: root, stdio: 'inherit' });
  assert.equal(init.status, 0);
  command([...compose, 'up', '-d', '--wait', 'db']);
  const first = await Promise.all([1, 2].map(() => exec(docker, flyway(migrations, 'migrate'), { cwd: root })));
  for (const { stdout } of first) console.log(stdout.trim());
  assert.match(first.map(result => result.stdout).join('\n'), /Community/i);
  console.log(command(flyway(migrations, 'validate')));
  console.log(command(flyway(migrations, 'info')));
  assert.equal(admin("SELECT string_agg(version, ',' ORDER BY installed_rank) FROM gleb.flyway_schema_history WHERE success AND version IS NOT NULL;"), '1,2');
  const migrationCompose = [...compose, '-f', 'compose.yaml', '-f', 'compose.migrations.yaml'];
  command([...migrationCompose, 'config', '--quiet']);
  assert.match(command([...migrationCompose, 'run', '--rm', 'migrate', 'validate']), /Successfully validated 2 migrations/);
  console.log('Compose migration service validated the same two versions.');

  await mkdir(scratch, { recursive: true });
  await cp(migrations, scratch, { recursive: true });
  const v1 = resolve(scratch, 'V1__storage.sql');
  const original = await readFile(v1, 'utf8');
  await writeFile(v1, original + '\nSELECT 1;\n');
  command(flyway(scratch, 'validate'), { failure: /checksum mismatch/i });
  await writeFile(v1, original);
  const v3 = resolve(scratch, 'V3__failure_probe.sql');
  await writeFile(v3, 'CREATE TABLE gleb.failure_probe (id integer); SELECT 1/0;\n');
  command(flyway(scratch, 'migrate'), { failure: /division by zero/i });
  assert.equal(admin("SELECT to_regclass('gleb.failure_probe') IS NULL;"), 't');
  assert.equal(admin("SELECT count(*) FROM gleb.flyway_schema_history WHERE version = '3';"), '0');
  await writeFile(v3, 'CREATE TABLE gleb.failure_probe (id integer);\n');
  command(flyway(scratch, 'migrate'));
  command(flyway(scratch, 'validate'));
  command(flyway(migrations, 'validate'), { failure: /not resolved locally/i });
  console.log('Concurrent migrations, history, checksum rejection, transactional rollback, retry and ahead-schema rejection passed.');

  const other = '00000000-0000-4000-8000-000000000002';
  const foreign = '00000000-0000-4000-8000-000000000099';
  admin(`INSERT INTO gleb.accounts VALUES ('${other}');
    INSERT INTO gleb.contacts (account_id,contact_id,name) VALUES ('${other}','${foreign}',decode('4200','hex'));
    INSERT INTO gleb.photos VALUES ('${other}','${foreign}',decode('ffd8ffd9','hex'));`);
  const assertions = await readFile(resolve(root, 'tests/diagnostics/postgres-005e.sql'), 'utf8');
  command([...compose, 'exec', '-T', 'db', 'sh', '-ec',
    'export PGPASSWORD="$(cat /run/secrets/db_app)"; exec psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -U gleb_app -d gleb'],
  { input: assertions });
  console.log('Application-role privileges, RLS, scoped foreign keys and storage constraints passed.');

  const dump = command([...compose, 'exec', '-T', 'db', 'pg_dump', '-U', 'postgres', '-d', 'gleb']);
  admin('CREATE DATABASE gleb_restore TEMPLATE template0;');
  admin(dump + '\n', 'gleb_restore');
  const snapshot = `SELECT concat_ws('|', encode(p.about,'hex'), encode(o.request_bytes,'hex'),
    encode(o.response_bytes,'hex'), encode(i.source_snapshot,'hex'))
    FROM gleb.profiles p JOIN gleb.operations o USING (account_id) JOIN gleb.import_runs i USING (account_id);`;
  assert.equal(admin(snapshot, 'gleb_restore'), '4100000000d8|4100000000d8|4200000000dc|4100000000d8');
  assert.equal(admin("SELECT count(*) FROM pg_policies WHERE schemaname='gleb';", 'gleb_restore'), '9');
  console.log('Backup restored to a separate synthetic database with exact bytes and all nine policies.');
} finally {
  const stopped = spawnSync(docker, [...compose, 'stop', 'db'], { cwd: root, stdio: 'inherit' });
  if (stopped.status !== 0) process.exitCode = 1;
}
