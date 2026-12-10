import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import pg from 'pg';

async function connectionOptions(user, secret) {
  return {
    host: 'db', database: 'gleb', user,
    password: (await readFile('/run/secrets/' + secret, 'utf8')).trim(),
    connectionTimeoutMillis: 5000, statement_timeout: 15000,
  };
}

const owner = new pg.Client(await connectionOptions('gleb_migrator', 'db_migrator'));
const samples = ['', 'a\u0000b', '\ud800a', 'a\udfff', '\u{1f600}', 'e\u0301', 'é', '\u{1f600}\u0000x'.repeat(16000)];
async function verify() {
  const { rows } = await owner.query('SELECT id FROM gleb.events ORDER BY id');
  assert.deepEqual(rows.map(row => row.id), [1, 4]);
  const binary = await owner.query('SELECT payload, octet_length(payload) AS bytes, pg_typeof(payload)::text AS type FROM gleb.samples ORDER BY id');
  assert.equal(binary.rows.length, samples.length);
  for (const [index, row] of binary.rows.entries()) {
    assert.ok(Buffer.isBuffer(row.payload));
    assert.equal(row.type, 'bytea');
    assert.equal(row.bytes, samples[index].length * 2);
    assert.equal(row.payload.toString('utf16le'), samples[index]);
  }
  console.log('Persisted COMMITs and exact UTF-16LE BYTEA verified; no partial or uncommitted rows.');
}

async function exercise() {
  const peer = new pg.Client(await connectionOptions('gleb_migrator', 'db_migrator'));
  await peer.connect();
  try {
    await owner.query(`
      CREATE TABLE gleb.parents (id integer PRIMARY KEY);
      CREATE TABLE gleb.events (
        id integer PRIMARY KEY, parent_id integer NOT NULL REFERENCES gleb.parents,
        amount integer NOT NULL CHECK (amount > 0), label text NOT NULL UNIQUE
      );
      CREATE TABLE gleb.samples (id integer PRIMARY KEY, payload bytea NOT NULL);
      CREATE TABLE gleb.counter (id integer PRIMARY KEY, value integer NOT NULL);
      INSERT INTO gleb.parents VALUES (1);
      INSERT INTO gleb.counter VALUES (1, 0);
      INSERT INTO gleb.events VALUES (1,1,1,'committed');
      CREATE TABLE gleb.scoped (account text PRIMARY KEY);
      INSERT INTO gleb.scoped VALUES ('a'), ('b');
      ALTER TABLE gleb.scoped ENABLE ROW LEVEL SECURITY;
      CREATE POLICY account ON gleb.scoped TO gleb_app
        USING (account = current_setting('gleb.account_id', true))
        WITH CHECK (account = current_setting('gleb.account_id', true));
      GRANT SELECT, INSERT ON gleb.scoped TO gleb_app;
    `);
    await owner.query('BEGIN');
    await owner.query("INSERT INTO gleb.events VALUES (2,1,2,'partial')");
    await assert.rejects(owner.query("INSERT INTO gleb.events VALUES (3,1,0,'invalid')"), { code: '23514' });
    await assert.rejects(owner.query('SELECT 1'), { code: '25P02' });
    await owner.query('ROLLBACK');
    for (const [values, code] of [
      ["1,1,1,'other'", '23505'], ["9,1,1,'committed'", '23505'],
      ["9,99,1,'orphan'", '23503'], ["9,NULL,1,'null'", '23502'],
    ]) await assert.rejects(owner.query('INSERT INTO gleb.events VALUES (' + values + ')'), { code });
    await owner.query('BEGIN');
    await owner.query("INSERT INTO gleb.events VALUES (3,1,1,'rollback')");
    assert.equal((await peer.query('SELECT id FROM gleb.events WHERE id=3')).rowCount, 0);
    await owner.query('ROLLBACK');

    await Promise.all([owner, peer].map(async client => {
      for (let i = 0; i < 20; i++) await client.query('UPDATE gleb.counter SET value=value+1 WHERE id=1');
    }));
    assert.equal((await owner.query('SELECT value FROM gleb.counter')).rows[0].value, 40);

    await owner.query('BEGIN');
    await owner.query('SELECT * FROM gleb.counter FOR UPDATE');
    try {
      await peer.query("SET lock_timeout='200ms'");
      let start = performance.now();
      await assert.rejects(peer.query('UPDATE gleb.counter SET value=999'), { code: '55P03' });
      const lockMs = performance.now() - start;
      await peer.query("SET statement_timeout='200ms'");
      start = performance.now();
      await assert.rejects(peer.query('SELECT pg_sleep(5)'), { code: '57014' });
      const queryMs = performance.now() - start;
      for (const elapsed of [lockMs, queryMs]) assert.ok(elapsed >= 150 && elapsed < 2000, String(elapsed));
      assert.equal((await peer.query('SELECT value FROM gleb.counter')).rows[0].value, 40);
      console.log('Lock/query deadlines in ms:', Math.round(lockMs), Math.round(queryMs));
    } finally {
      await owner.query('ROLLBACK');
    }

    for (const [id, sample] of samples.entries()) {
      await owner.query('INSERT INTO gleb.samples VALUES ($1,$2)', [id, Buffer.from(sample, 'utf16le')]);
    }
    await owner.query('BEGIN');
    await owner.query("INSERT INTO gleb.events VALUES (4,1,1,'commit-before-crash')");
    await owner.query('COMMIT');
    await verify();
  } finally {
    await peer.end();
  }
}

async function context() {
  const config = await connectionOptions('gleb_app', 'db_app');
  const pool = new pg.Pool({ ...config, max: 1 });
  let pid;
  try {
    for (const [account, outcome] of [['a', 'COMMIT'], ['b', 'ROLLBACK'], ['a', 'error']]) {
      const client = await pool.connect();
      try {
        pid ??= client.processID;
        assert.equal(client.processID, pid);
        assert.equal((await client.query('SELECT * FROM gleb.scoped')).rowCount, 0);
        await client.query('BEGIN');
        await client.query("SELECT set_config('gleb.account_id',$1,true)", [account]);
        assert.deepEqual((await client.query('SELECT account FROM gleb.scoped')).rows, [{ account }]);
        if (outcome === 'error') {
          await assert.rejects(client.query("INSERT INTO gleb.scoped VALUES ('b')"), { code: '42501' });
        }
        await client.query(outcome === 'error' ? 'ROLLBACK' : outcome);
      } finally {
        client.release();
      }
      assert.equal((await pool.query('SELECT * FROM gleb.scoped')).rowCount, 0);
    }
    console.log('Same-backend RLS context isolation passed after COMMIT, ROLLBACK and SQL error.');
  } finally {
    await pool.end();
  }
}

const mode = process.argv[2];
try {
  await owner.connect();
  if (mode === 'exercise') {
    await exercise();
    await context();
  } else if (mode === 'verify') {
    await verify();
  } else if (mode === 'crash-ready') {
    await owner.query('BEGIN');
    await owner.query("INSERT INTO gleb.events VALUES (5,1,1,'uncommitted-at-crash')");
    const disconnected = new Promise((_, reject) => owner.once('error', reject));
    const sleeping = owner.query('SELECT pg_sleep(60)');
    console.log('005D_CRASH_READY');
    await Promise.race([sleeping, disconnected]);
    throw new Error('Expected the database to be killed');
  } else {
    throw new Error('Expected exercise, verify or crash-ready');
  }
} catch (error) {
  if (mode !== 'crash-ready' || !['57P01', '57P02', 'ECONNRESET'].includes(error.code) &&
      error.message !== 'Connection terminated unexpectedly') throw error;
  console.log('Open transaction lost its server connection during crash.');
} finally {
  await owner.end();
}
