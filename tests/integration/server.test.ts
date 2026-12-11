import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http';
import { connect } from 'node:net';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createGlebServer, listen, LOOPBACK, stop } from '../../src/server/server.ts';
import { MAX_BODY_BYTES } from '../../src/server/requests.ts';
import { fixtureId, fixtureName, temporaryContactService } from '../fixtures/contact-service.ts';

const contact = '/api/v1/contacts/' + fixtureId;
const messages = contact + '/messages';

test('F-08 accepts the maximum escaped editor payload while retaining the message limit', async t => {
  const service = temporaryContactService();
  let received: unknown;
  service.createContact = async (id, input) => {
    received = input;
    return { kind: 'updated', contact: { id, name: input.name, revision: 0, details: input.details } };
  };
  const { port } = await start(t, { service });
  const headers = await mutationHeaders(port);
  const input = {
    operationId: 'escaped_payload', expectedRevision: 0, name: '\uD800'.repeat(120),
    details: { source: '\u0000'.repeat(4000), character: '\uD800'.repeat(4000),
      history: '\uDC00'.repeat(4000), localAbout: '😀'.repeat(2000), mode: 'ru', useProfile: true },
  };
  for (const localAbout of [input.details.localAbout, '\u0000'.repeat(4000)]) {
    const update = { ...input, details: { ...input.details, localAbout } };
    const body = JSON.stringify(update);
    assert.ok(Buffer.byteLength(body) > MAX_BODY_BYTES);
    assert.equal((await send(port, contact, { method: 'POST', headers, body })).status, 200);
    assert.deepEqual(received, update);
    problem(await send(port, messages, { method: 'POST', headers, body }), 413, 'body_too_large');
  }
});

interface Reply {
  status: number;
  headers: IncomingHttpHeaders;
  text: string;
}

interface RequestOptions {
  method?: string;
  headers?: OutgoingHttpHeaders;
  body?: string;
  omitHost?: boolean;
}

function send(port: number, path: string, options: RequestOptions = {}): Promise<Reply> {
  const { method = 'GET', headers, body, omitHost } = options;
  const presentHeaders = headers && Object.fromEntries(Object.entries(headers).filter(([, value]) => value !== undefined));
  return new Promise((resolve, reject) => {
    const req = request({
      host: LOOPBACK, port, path, method, headers: presentHeaders, setHost: !omitHost, agent: false, timeout: 5000,
    }, response => {
      const chunks: Buffer[] = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => resolve({
        status: response.statusCode!, headers: response.headers, text: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(Error('Test request timed out')));
    req.end(body);
  });
}

function raw(port: number, data: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, LOOPBACK, () => socket.write(data));
    const chunks: Buffer[] = [];
    socket.setTimeout(5000, () => socket.destroy(Error('Raw test request timed out')));
    socket.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    socket.on('end', () => resolve(Buffer.concat(chunks).toString()));
    socket.on('error', reject);
  });
}

async function start(t: TestContext, options?: Parameters<typeof createGlebServer>[0]) {
  const server = await createGlebServer(options);
  const port = await listen(server, 0);
  t.after(() => stop(server, 100));
  return { server, port, host: LOOPBACK + ':' + port, origin: 'http://' + LOOPBACK + ':' + port };
}

function problem(reply: Reply, status: number, code: string) {
  assert.equal(reply.status, status);
  assert.equal(JSON.parse(reply.text).error.code, code);
  assert.equal(reply.headers['cache-control'], 'no-store');
}

async function mutationHeaders(port: number) {
  const session = await send(port, '/api/v1/session');
  assert.equal(session.status, 200);
  assert.equal(session.headers['cache-control'], 'no-store');
  const { token } = JSON.parse(session.text);
  assert.match(token, /^[a-f0-9]{64}$/);
  return { Origin: 'http://' + LOOPBACK + ':' + port, 'X-Gleb-Token': token, 'Content-Type': 'application/json' };
}

test('loopback, real frontend resources, health and unavailable production storage', async t => {
  const { server, port } = await start(t);
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  assert.equal(address.address, LOOPBACK);
  const page = await send(port, '/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-type']!, /text\/html/);
  assert.match(page.text, /type="module" src="\.\/js\/app\.js"/);
  assert.equal(page.headers['x-content-type-options'], 'nosniff');
  assert.ok(page.headers['content-security-policy']);
  assert.match((await send(port, '/css/app.css')).headers['content-type']!, /text\/css/);
  assert.match((await send(port, '/js/app.js')).headers['content-type']!, /text\/javascript/);
  assert.equal((await send(port, '/js/ui/chat.js', { method: 'HEAD' })).text, '');
  assert.deepEqual(JSON.parse((await send(port, '/api/v1/health')).text), { status: 'ok', storage: 'unavailable' });
  problem(await send(port, contact), 503, 'storage_unavailable');
  const headers = await mutationHeaders(port);
  problem(await send(port, messages, { method: 'POST', headers, body: '{"operationId":"op","text":"synthetic"}' }),
    503, 'storage_unavailable');
});

test('wrong method and exact public resource allowlist', async t => {
  const { port, origin } = await start(t);
  const wrong = await send(port, '/api/v1/health', { method: 'POST', headers: { Origin: origin } });
  problem(wrong, 405, 'method_not_allowed');
  assert.equal(wrong.headers.allow, 'GET, HEAD');
  for (const path of [
    '/missing', '/legacy', '/gleb-messenger-prototype.html', '/.gitignore', '/package.json',
    '/tests/fixtures/state.ts', '/src/server/server.ts', '/js/', '/css/../index.html',
    '/css/%2e%2e/index.html', '/js%2fapp.js', '/js\\app.js', '/%69ndex.html',
  ]) problem(await send(port, path), 404, 'not_found');
});

test('checks exact Host, including missing and duplicate values; ignores forwarded host', async t => {
  const { port, host } = await start(t);
  const health = '/api/v1/health';
  assert.equal((await send(port, health, { headers: { Host: host } })).status, 200);
  for (const value of ['localhost:' + port, LOOPBACK, 'example.invalid:' + port, host + ', ' + host]) {
    problem(await send(port, health, { headers: { Host: value, 'X-Forwarded-Host': host } }), 403, 'invalid_host');
  }
  problem(await send(port, health, { omitHost: true }), 403, 'invalid_host');
  assert.match(await raw(port, 'GET / HTTP/1.1\r\nHost: ' + host + '\r\nHost: ' + host + '\r\nConnection: close\r\n\r\n'),
    /^HTTP\/1\.1 403/);
});

test('Origin and token guards reject external, missing, null and ambiguous values', async t => {
  const { port, host, origin } = await start(t, { service: temporaryContactService() });
  const headers = await mutationHeaders(port);
  const initial = (await send(port, contact)).text;
  assert.equal((await send(port, '/api/v1/session', { headers: { Origin: origin } })).headers['access-control-allow-origin'], undefined);
  problem(await send(port, '/api/v1/session', { headers: { Origin: 'http://example.invalid' } }), 403, 'invalid_origin');
  const body = '{"name":"Synthetic update","expectedRevision":0}';
  for (const Origin of [undefined, 'null', 'http://example.invalid', origin + ', ' + origin]) {
    problem(await send(port, contact, { method: 'PATCH', headers: { ...headers, Origin }, body }), 403, 'invalid_origin');
  }
  assert.match(await raw(port, 'PATCH ' + contact + ' HTTP/1.1\r\nHost: ' + host +
    '\r\nOrigin: ' + origin + '\r\nOrigin: ' + origin + '\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'),
  /^HTTP\/1\.1 403/);
  for (const token of [undefined, 'f'.repeat(63), 'z'.repeat(64), headers['X-Gleb-Token'] + ', ' + headers['X-Gleb-Token']]) {
    problem(await send(port, contact, { method: 'PATCH', headers: { ...headers, 'X-Gleb-Token': token }, body }),
      403, 'invalid_token');
  }
  assert.equal((await send(port, contact)).text, initial);
  assert.equal((await send(port, contact, { method: 'PATCH', headers, body })).status, 200);
  const other = await start(t);
  const next = await mutationHeaders(other.port);
  assert.notEqual(headers['X-Gleb-Token'], next['X-Gleb-Token']);
});

test('runtime validation, content type and body limits preserve state', async t => {
  const { port } = await start(t, { service: temporaryContactService() });
  const headers = await mutationHeaders(port);
  const initial = (await send(port, contact)).text;
  const patch = (body: string, extra?: OutgoingHttpHeaders) => send(port, contact, {
    method: 'PATCH', headers: { ...headers, ...extra }, body,
  });
  problem(await patch('{'), 400, 'invalid_json');
  for (const value of [[], { name: true, expectedRevision: 0 }, { name: 'ok', expectedRevision: -1 },
    { name: 'ok', expectedRevision: 0, extra: true }]) {
    problem(await patch(JSON.stringify(value)), 400, 'invalid_input');
  }
  problem(await patch('{}', { 'Content-Type': 'text/plain' }), 415, 'unsupported_media_type');
  problem(await patch('', { 'Content-Length': MAX_BODY_BYTES + 1 }), 413, 'body_too_large');
  problem(await patch('x'.repeat(MAX_BODY_BYTES + 1), { 'Transfer-Encoding': 'chunked' }), 413, 'body_too_large');
  problem(await send(port, '/api/v1/contacts/' + 'x'.repeat(65)), 400, 'invalid_input');
  problem(await send(port, '/api/v1/contacts/unknown'), 404, 'not_found');
  assert.equal((await send(port, contact)).text, initial);
});

test('header overflow and incomplete headers receive bounded parser errors', async t => {
  const { port, host } = await start(t, { headerTimeoutMs: 200 });
  const first = 'GET / HTTP/1.1\r\nHost: ' + host;
  assert.match(await raw(port, first + '\r\nX-Filler: ' + 'x'.repeat(9000) + '\r\n\r\n'), /^HTTP\/1\.1 431/);
  assert.match(await raw(port, first + '\r\nX-Pending:'), /^HTTP\/1\.1 408/);
});

test('stalled and disconnected request bodies cannot change a record', async t => {
  const { server, port, host, origin } = await start(t, { service: temporaryContactService(), bodyTimeoutMs: 200 });
  const headers = await mutationHeaders(port);
  const initial = (await send(port, contact)).text;
  const partial = 'PATCH ' + contact + ' HTTP/1.1\r\nHost: ' + host + '\r\nOrigin: ' + origin +
    '\r\nX-Gleb-Token: ' + headers['X-Gleb-Token'] +
    '\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{"name":';
  assert.match(await raw(port, partial), /^HTTP\/1\.1 408[\s\S]*body_timeout/);
  const accepted = once(server, 'request');
  const socket = connect(port, LOOPBACK);
  socket.on('error', () => {});
  try {
    await once(socket, 'connect');
    socket.write(partial);
    const [incoming] = await accepted;
    const aborted = once(incoming, 'aborted');
    socket.destroy();
    await aborted;
  } finally {
    socket.destroy();
  }
  assert.equal((await send(port, contact)).text, initial);
});

test('revision checks and idempotent parallel message operations', async t => {
  const { port } = await start(t, { service: temporaryContactService(() => 12345) });
  const headers = await mutationHeaders(port);
  const patch = (name: string, expectedRevision: number) =>
    send(port, contact, { method: 'PATCH', headers, body: JSON.stringify({ name, expectedRevision }) });
  const append = (operationId: string, text: string) =>
    send(port, messages, { method: 'POST', headers, body: JSON.stringify({ operationId, text }) });

  assert.deepEqual(JSON.parse((await send(port, contact)).text),
    { contact: { id: fixtureId, name: fixtureName, revision: 0 }, messages: [] });
  const firstEdits = await Promise.all([patch('Edit A', 0), patch('Edit B', 0)]);
  assert.deepEqual(firstEdits.map(x => x.status).sort(), [200, 409]);
  problem(firstEdits.find(x => x.status === 409)!, 409, 'revision_conflict');
  const accepted = JSON.parse(firstEdits.find(x => x.status === 200)!.text).contact;
  assert.deepEqual(JSON.parse((await send(port, contact)).text).contact, accepted);

  const submissions = await Promise.all([append('op1', 'Message A'), append('op2', 'Message B'), append('op1', 'Message A')]);
  assert.deepEqual(submissions.map(x => x.status).sort(), [200, 201, 201]);
  const stored = JSON.parse((await send(port, messages)).text).messages;
  assert.deepEqual(stored.map((x: { sequence: number }) => x.sequence), [1, 2]);
  assert.deepEqual(stored.map((x: { at: number }) => x.at), [12345, 12345]);
  const op1 = JSON.parse(submissions[0].text).message;
  assert.deepEqual(JSON.parse(submissions[2].text).message, op1);
  assert.equal((await patch('Later edit', 1)).status, 200);
  assert.deepEqual(JSON.parse((await append('op1', 'Message A')).text), { message: op1, replayed: true });
  problem(await append('op1', 'Different content'), 409, 'operation_conflict');
  assert.deepEqual(JSON.parse((await send(port, messages)).text).messages, stored);
});

test('asynchronous failure is sanitized and leaves no partial message or idempotency record', async t => {
  let fail = true;
  const { port } = await start(t, { service: temporaryContactService(() => {
    if (fail) throw Error('internal fixture marker at private/path');
    return 12345;
  }) });
  const headers = await mutationHeaders(port);
  const body = '{"operationId":"retry","text":"Synthetic retry"}';
  const append = () => send(port, messages, { method: 'POST', headers, body });
  const rejected = await append();
  problem(rejected, 500, 'internal_error');
  assert.doesNotMatch(rejected.text, /fixture marker|private\/path|stack/);
  assert.deepEqual(JSON.parse((await send(port, messages)).text).messages, []);
  fail = false;
  assert.equal((await append()).status, 201);
  assert.deepEqual(JSON.parse((await send(port, messages)).text).messages.map((x: { sequence: number }) => x.sequence), [1]);
});

test('timed-out operation receives cancellation and cannot publish a later write', async t => {
  const service = temporaryContactService();
  let cancellationObserved = false;
  const { port } = await start(t, {
    operationTimeoutMs: 50,
    service: { ...service, async appendMessage(id, input, signal) {
      try {
        await delay(500, undefined, { signal });
        return await service.appendMessage(id, input, signal);
      } finally { cancellationObserved = signal.aborted; }
    } },
  });
  const headers = await mutationHeaders(port);
  problem(await send(port, messages, { method: 'POST', headers, body: '{"operationId":"slow","text":"Synthetic"}' }),
    504, 'operation_timeout');
  assert.equal(cancellationObserved, true);
  assert.deepEqual(JSON.parse((await send(port, messages)).text).messages, []);
});

test('busy port, graceful active request and rebind after stop', async t => {
  const service = temporaryContactService();
  let unblock!: () => void;
  let entered!: () => void;
  const gate = new Promise<void>(resolve => { unblock = resolve; });
  const started = new Promise<void>(resolve => { entered = resolve; });
  const { server, port } = await start(t, { service: { ...service, async getConversation(id, signal) {
    entered();
    await gate;
    return service.getConversation(id, signal);
  } } });
  const contender = await createGlebServer();
  t.after(() => stop(contender));
  await assert.rejects(listen(contender, port), { code: 'EADDRINUSE' });

  const inFlight = send(port, contact);
  await started;
  const closed = stop(server);
  unblock();
  assert.equal((await inFlight).status, 200);
  await closed;
  assert.equal(await listen(contender, port), port);
  assert.equal((await send(port, '/api/v1/health')).status, 200);
});
