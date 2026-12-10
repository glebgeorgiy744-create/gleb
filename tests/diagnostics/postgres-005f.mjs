import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { createConnection } from 'node:net';
import pg from 'pg';
import { runOperation } from './src/server/requests.ts';
import { createGlebServer, listen, stop } from './src/server/server.ts';
import { postgresContactService } from './src/storage/postgres.ts';

const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const id = '00000000-0000-4000-8000-000000000011';
const second = '00000000-0000-4000-8000-000000000012';
const origin = 'http://127.0.0.1:41738';
const token = (await call(200, '/api/v1/session')).token;
const path = '/api/v1/contacts/' + id;
const bytes = 'A\u0000😀e\u0301\ud800x\udfff';

function call(status, url, method = 'GET', value) {
  const payload = value === undefined ? undefined : JSON.stringify(value);
  return new Promise((resolve, reject) => {
    const req = request({ host: 'app', port: 41738, path: url, method, headers: {
      Host: '127.0.0.1:41738',
      ...(payload ? { Origin: origin, 'X-Gleb-Token': token, 'Content-Type': 'application/json' } : {}),
    } }, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', chunk => raw += chunk);
      res.once('end', () => {
        try {
          const result = JSON.parse(raw);
          if (status === undefined) resolve({ status: res.statusCode, result });
          else { assert.equal(res.statusCode, status, raw); resolve(result); }
        } catch (error) { reject(error); }
      });
    });
    req.once('error', reject);
    req.end(payload);
  });
}

const config = {
  host: 'db', database: 'gleb', user: 'gleb_app',
  password: (await readFile('/run/secrets/db_app', 'utf8')).trim(),
  max: 1, connectionTimeoutMillis: 1000, statement_timeout: 5000, query_timeout: 5500,
};
const pool = new pg.Pool(config);
const signal = () => new AbortController().signal;
const service = postgresContactService(pool, a);
const patch = { operationId: 'patch-1', name: bytes, expectedRevision: 0 };
const longName = '\ud800'.repeat(120);
const longTexts = ['\udfff'.repeat(4000), '\u0000'.repeat(4000)];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function ledger(account, keys) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('gleb.account_id',$1,true)", [account]);
    const { rows } = await client.query('SELECT operation_id FROM gleb.operations WHERE operation_id=ANY($1) ORDER BY operation_id', [keys]);
    return rows.map(row => row.operation_id);
  } finally {
    try { await client.query('ROLLBACK'); } finally { client.release(); }
  }
}

async function withLocal(service, operationTimeoutMs, work) {
  const server = await createGlebServer({ service, operationTimeoutMs });
  const port = await listen(server, 0);
  const url = 'http://127.0.0.1:' + port;
  const { token } = await (await fetch(url + '/api/v1/session')).json();
  const post = input => fetch(url + path + '/messages', {
    method: 'POST', headers: { Origin: url, 'X-Gleb-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  try { await work(post, server); } finally { await stop(server); }
}

try {
  if (process.argv[2] === 'reopen') {
    assert.deepEqual((await call(200, path, 'PATCH', patch)).contact, { id, name: bytes, revision: 1 });
    assert.equal((await call(200, path + '/messages', 'POST', { operationId: 'lost', text: bytes })).replayed, true);
    const data = await call(200, path);
    assert.equal(data.contact.revision, 5);
    assert.equal(data.contact.name, longName);
    for (const text of longTexts) assert.equal(data.messages.filter(message => message.text === text).length, 1);
    assert.equal(data.messages.filter(message => message.text === bytes).length, 2);
    console.log('Original PATCH snapshot and response-loss POST replay survived backend restart.');
  } else if (process.argv[2] === 'workload') {
    const samples = [];
    const writes = [];
    const writer = (async () => {
      for (let n = 0; n < 20; n++) {
        const start = performance.now();
        await call(201, '/api/v1/contacts/' + second + '/messages', 'POST',
          { operationId: 'workload-' + n, text: 'synthetic workload' });
        writes.push(performance.now() - start);
      }
    })();
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      const result = await call(200, '/api/v1/contacts/10000000-0000-4000-8000-000000000001');
      assert.equal(result.messages.length, 1000);
      samples.push(performance.now() - start);
    }
    await writer;
    samples.sort((x, y) => x - y);
    writes.sort((x, y) => x - y);
    console.log(JSON.stringify({ contacts: 100, messages: 100000, apiReads: 30,
      p50Ms: +samples[14].toFixed(2), p95Ms: +samples[28].toFixed(2), maxMs: +samples[29].toFixed(2),
      competingWrites: 20, writeP95Ms: +writes[18].toFixed(2) }));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('gleb.account_id',$1,true)", [a]);
      const { rows } = await client.query(`EXPLAIN (ANALYZE, BUFFERS)
        SELECT message_id, sequence, role, body, sent_at_ms FROM gleb.messages
        WHERE account_id=$1 AND contact_id=$2 ORDER BY sequence`,
      [a, '10000000-0000-4000-8000-000000000001']);
      console.log(rows.map(row => row['QUERY PLAN']).join('\n'));
      await client.query('ROLLBACK');
    } finally { client.release(true); }
  } else {
    await call(400, path, 'PATCH', { name: 'missing key', expectedRevision: 0 });
    assert.equal((await call(200, path, 'PATCH', patch)).contact.name, bytes);
    await call(409, path, 'PATCH', { ...patch, operationId: 'stale' });
    await call(409, path, 'PATCH', { ...patch, name: 'changed' });
    await call(409, '/api/v1/contacts/' + second, 'PATCH', patch);
    await call(200, path, 'PATCH', { operationId: 'patch-2', name: 'later', expectedRevision: 1 });
    assert.equal((await call(200, path, 'PATCH', patch)).contact.revision, 1);
    const results = await Promise.all(Array.from({ length: 10 }, (_, n) =>
      call(201, path + '/messages', 'POST', { operationId: 'parallel-' + n, text: 'message ' + n })));
    assert.deepEqual(results.map(x => x.message.sequence).sort((x, y) => x - y), [1,2,3,4,5,6,7,8,9,10]);
    await call(409, path + '/messages', 'POST', { operationId: 'patch-1', text: bytes });

    // Send a real HTTP request without reading its response. Confirm persistence independently.
    const raw = JSON.stringify({ operationId: 'lost', text: bytes });
    const socket = createConnection({ host: 'app', port: 41738 }, () => {
      socket.write('POST ' + path + '/messages HTTP/1.1\r\nHost: 127.0.0.1:41738\r\nOrigin: ' + origin +
        '\r\nX-Gleb-Token: ' + token + '\r\nContent-Type: application/json\r\nContent-Length: ' +
        Buffer.byteLength(raw) + '\r\n\r\n' + raw);
    });
    socket.on('error', () => {});
    try {
      const until = performance.now() + 5000;
      while (!(await service.getConversation(id, signal())).messages.some(message => message.text === bytes)) {
        assert.ok(performance.now() < until, 'Response-loss operation did not commit');
        await new Promise(resolve => setTimeout(resolve, 20));
      }
    } finally { socket.destroy(); }
    assert.equal((await call(200, path + '/messages', 'POST', { operationId: 'lost', text: bytes })).message.text, bytes);

    const lock = new pg.Client(config);
    await lock.connect();
    try {
      await lock.query('BEGIN');
      await lock.query("SELECT set_config('gleb.account_id',$1,true)", [a]);
      await lock.query('SELECT 1 FROM gleb.contacts WHERE contact_id=$1 FOR UPDATE', [id]);
      const locked = await call(504, path + '/messages', 'POST', { operationId: 'locked', text: 'must not persist' });
      assert.equal(locked.error.code, 'operation_timeout');
      const controller = new AbortController();
      const pending = service.appendMessage(id, { operationId: 'cancelled', text: 'must not persist' }, controller.signal);
      const observed = assert.rejects(pending, { code: 'request_aborted' });
      await delay(50);
      controller.abort();
      await lock.query('ROLLBACK');
      await observed;
    } finally { await lock.end(); }
    assert.equal((await service.getConversation(id, signal())).messages.length, 11);

    const stalled = new pg.Pool(config);
    const connectStalled = stalled.connect.bind(stalled);
    stalled.connect = async () => {
      const client = await connectStalled();
      const query = client.query.bind(client);
      client.query = async (...args) => {
        const result = await query(...args);
        if (String(args[0]).startsWith('INSERT INTO gleb.operations')) {
          // Block the event loop so the AbortSignal timer cannot fire before the next deadline check.
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
        }
        return result;
      };
      return client;
    };
    const expired = { operationId: 'monotonic', text: 'deadline proof' };
    try {
      await assert.rejects(runOperation(300, signal(), expiry =>
        postgresContactService(stalled, a).appendMessage(id, expired, expiry)), { code: 'operation_timeout' });
    } finally { await stalled.end(); }
    assert.equal((await service.appendMessage(id, expired, signal())).kind, 'created');

    // Model a lost COMMIT acknowledgement after PostgreSQL has actually committed.
    for (const committed of [true, false]) {
      const injected = new pg.Pool(config);
      const connect = injected.connect.bind(injected);
      injected.connect = async () => {
        const client = await connect();
        const query = client.query.bind(client);
        client.query = async (...args) => {
          if (args[0] !== 'COMMIT') return query(...args);
          if (committed) await query(...args);
          throw Object.assign(new Error('Synthetic COMMIT connection loss'), { code: 'ECONNRESET' });
        };
        return client;
      };
      const retry = { operationId: 'unknown-commit-' + committed, text: committed ? bytes : 'commit not sent' };
      try {
        await assert.rejects(postgresContactService(injected, a).appendMessage(id, retry, signal()), { code: 'commit_unknown' });
      } finally { await injected.end(); }
      assert.equal((await service.appendMessage(id, retry, signal())).kind, committed ? 'replayed' : 'created');
    }
    const other = postgresContactService(pool, b);
    assert.equal(await other.getConversation(second, signal()), null);
    assert.equal((await other.updateContact(second, { ...patch, operationId: 'foreign-patch' }, signal())).kind, 'not-found');
    assert.equal((await other.appendMessage(second, { operationId: 'foreign-post', text: 'blocked' }, signal())).kind, 'not-found');
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM gleb.contacts')).rows[0].count, 0);
    const local = await createGlebServer({ service, headerTimeoutMs: 200 });
    const port = await listen(local, 0);
    try {
      await new Promise((resolve, reject) => {
        const idle = createConnection(port, '127.0.0.1');
        idle.setTimeout(1500, () => { idle.destroy(); reject(new Error('Idle header deadline missed')); });
        idle.once('error', reject);
        idle.once('close', resolve);
      });
      const blocker = new pg.Client(config);
      await blocker.connect();
      try {
        await blocker.query('BEGIN');
        await blocker.query("SELECT set_config('gleb.account_id',$1,true)", [a]);
        await blocker.query('SELECT 1 FROM gleb.contacts WHERE contact_id=$1 FOR UPDATE', [id]);
        const localOrigin = 'http://127.0.0.1:' + port;
        const session = await (await fetch(localOrigin + '/api/v1/session')).json();
        const active = fetch(localOrigin + path + '/messages', {
          method: 'POST', headers: { Origin: localOrigin, 'X-Gleb-Token': session.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ operationId: 'shutdown-drain', text: 'finish before stop' }),
        });
        const until = performance.now() + 750;
        for (;;) {
          await blocker.query('SELECT pg_stat_clear_snapshot()');
          const waiting = await blocker.query(`SELECT pid FROM pg_stat_activity
            WHERE pid <> pg_backend_pid() AND wait_event_type='Lock' AND query LIKE '%FOR UPDATE%'`);
          if (waiting.rowCount) break;
          assert.ok(performance.now() < until, 'Request did not reach the active lock wait');
          await new Promise(resolve => setTimeout(resolve, 10));
        }
        const stopped = stop(local);
        await blocker.query('ROLLBACK');
        assert.equal((await active).status, 201);
        await stopped;
      } finally { await blocker.end(); }
    } finally { await stop(local); }

    const samePost = { operationId: 'same-post', text: 'one message' };
    const responses = await Promise.all([call(undefined, path + '/messages', 'POST', samePost),
      call(undefined, path + '/messages', 'POST', samePost)]);
    assert.deepEqual(responses.map(row => row.status).sort(), [200, 201]);
    assert.deepEqual(responses[0].result.message, responses[1].result.message);
    assert.deepEqual(responses.map(row => row.result.replayed).sort(), [false, true]);
    const samePatch = { operationId: 'same-patch', name: 'one revision', expectedRevision: 2 };
    const patchResults = await Promise.all([call(200, path, 'PATCH', samePatch), call(200, path, 'PATCH', samePatch)]);
    assert.deepEqual(patchResults[0], patchResults[1]);
    assert.equal(patchResults[0].contact.revision, 3);
    const race = ['race-a', 'race-b'].map(operationId =>
      call(undefined, path, 'PATCH', { operationId, name: operationId, expectedRevision: 3 }));
    const outcomes = await Promise.all(race);
    assert.deepEqual(outcomes.map(result => result.status).sort(), [200, 409]);
    const winner = outcomes[0].status === 200 ? 'race-a' : 'race-b';
    const loser = outcomes.find(result => result.status === 409);
    assert.equal(loser.result.error.code, 'revision_conflict');
    assert.deepEqual((await call(200, path)).contact, { id, name: winner, revision: 4 });
    assert.deepEqual(await ledger(a, ['same-post','same-patch','race-a','race-b']), [winner,'same-patch','same-post']);
    assert.equal((await other.getConversation(id, signal())).contact.name, 'C');
    assert.equal((await other.updateContact(id, { ...samePatch, expectedRevision: 0, name: 'B name' }, signal())).kind, 'updated');
    assert.equal((await other.appendMessage(id, { ...samePost, text: 'B private' }, signal())).kind, 'created');
    assert.deepEqual(await ledger(b, ['same-post','same-patch','foreign-patch','foreign-post']), ['same-patch','same-post']);
    assert.equal((await other.getConversation(id, signal())).messages[0].text, 'B private');
    assert.equal((await service.getConversation(id, signal())).messages.filter(message => message.text === 'one message').length, 1);
    await call(200, path, 'PATCH', { operationId: 'long-name', name: longName, expectedRevision: 4 });
    for (const [i, text] of longTexts.entries()) {
      assert.equal((await call(201, path + '/messages', 'POST', { operationId: 'long-' + i, text })).message.text, text);
    }

    for (const sent of [true, false]) {
      const injected = new pg.Pool(config);
      const connect = injected.connect.bind(injected);
      let entered = false;
      const { promise: resume, resolve: releaseCommit } = Promise.withResolvers();
      injected.connect = async () => {
        const client = await connect();
        const query = client.query.bind(client);
        client.query = async (...args) => {
          if (args[0] !== 'COMMIT') return query(...args);
          entered = true;
          if (sent) await query(...args);
          await resume;
          throw Object.assign(new Error('Synthetic loss during COMMIT'), { code: 'ECONNRESET' });
        };
        return client;
      };
      const input = { operationId: 'http-commit-' + sent, text: 'HTTP COMMIT ' + sent };
      try {
        await withLocal(postgresContactService(injected, a), 250, async post => {
          const response = await post(input);
          assert.ok(entered, 'HTTP timeout did not occur during COMMIT');
          assert.equal(response.status, 503);
          const error = (await response.json()).error;
          assert.equal(error.code, 'commit_unknown');
          assert.match(error.message, /original operation ID/);
        });
      } finally { releaseCommit(); await injected.end(); }
      const retry = await call(sent ? 200 : 201, path + '/messages', 'POST', input);
      assert.equal(retry.replayed, sent);
      assert.deepEqual(await ledger(a, [input.operationId]), [input.operationId]);
    }

    const held = await pool.connect();
    try {
      await withLocal(service, 120, async post => {
        const response = await post({ operationId: 'exhaustion', text: 'must not persist' });
        assert.equal(response.status, 504);
        assert.equal((await response.json()).error.code, 'operation_timeout');
      });
    } finally { held.release(); }
    const blocker = new pg.Client(config);
    await blocker.connect();
    try {
      await blocker.query('BEGIN');
      await blocker.query("SELECT set_config('gleb.account_id',$1,true)", [a]);
      await blocker.query('SELECT 1 FROM gleb.contacts WHERE contact_id=$1 FOR UPDATE', [id]);
      await withLocal(service, 5000, async (post, server) => {
        const forced = assert.rejects(post({ operationId: 'forced', text: 'must not persist' }));
        const until = performance.now() + 750;
        for (;;) {
          await blocker.query('SELECT pg_stat_clear_snapshot()');
          if ((await blocker.query(`SELECT pid FROM pg_stat_activity WHERE pid <> pg_backend_pid()
            AND wait_event_type='Lock' AND query LIKE '%FOR UPDATE%'`)).rowCount) break;
          assert.ok(performance.now() < until, 'Forced shutdown did not observe active transaction');
          await delay(10);
        }
        await stop(server, 20);
        await forced;
      });
      await blocker.query('ROLLBACK');
    } finally { await blocker.end(); }
    assert.deepEqual(await ledger(a, ['cancelled','locked','exhaustion','forced']), []);
    assert.equal((await service.getConversation(id, signal())).messages.some(message => message.text === 'must not persist'), false);
    assert.equal((await service.appendMessage(id, { operationId: 'reuse', text: 'pool reused' }, signal())).kind, 'created');
    console.log('GREV-001/004/005 HTTP outcome, concurrency, Unicode, cancellation, forced closure and pool reuse passed.');
    console.log('HTTP validation, concurrent sequences, replay, response loss, commit ambiguity, deadlines and pool isolation passed.');
  }
} finally {
  await pool.end();
}
