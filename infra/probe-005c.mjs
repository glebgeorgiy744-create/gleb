import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const pool = new pg.Pool({
  host: 'db',
  database: 'gleb',
  user: 'gleb_app',
  password: (await readFile('/run/secrets/db_app', 'utf8')).trim(),
  max: 1,
  connectionTimeoutMillis: 5000,
});

try {
  const { rows: [identity] } = await pool.query(
    "SELECT current_user AS role, has_schema_privilege(current_user, 'gleb', 'CREATE') AS can_create",
  );
  assert.deepEqual(identity, { role: 'gleb_app', can_create: false });
  await assert.rejects(pool.query('CREATE TABLE gleb.denied_probe (id integer)'), { code: '42501' });
  const sample = 'A\u0000😀\ud800Z\udfff';
  const { rows: [result] } = await pool.query('SELECT $1::bytea AS bytes', [Buffer.from(sample, 'utf16le')]);
  assert.equal(result.bytes.toString('utf16le'), sample);
  for (const end of ['COMMIT', 'ROLLBACK']) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('gleb.account_id', 'synthetic-a', true)");
      const { rows: [inside] } = await client.query("SELECT current_setting('gleb.account_id') AS account");
      assert.equal(inside.account, 'synthetic-a');
      await client.query(end);
    } finally {
      client.release();
    }
    const { rows: [outside] } = await pool.query("SELECT current_setting('gleb.account_id', true) AS account");
    assert.ok(outside.account === '' || outside.account === null);
  }
  console.log('App login, denied DDL, exact UTF-16LE and pooled context checks passed.');
} finally {
  await pool.end();
}
