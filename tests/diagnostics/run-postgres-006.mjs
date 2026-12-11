import { startSyntheticRun } from './synthetic-retention.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

assert.equal(process.version, 'v26.15.0');
const root = fileURLToPath(new URL('../..', import.meta.url));
const docker = process.argv[2] ?? 'docker';
await mkdir(resolve(root, '.tmp'), { recursive: true });
const copy = await mkdtemp(resolve(root, '.tmp', 'postgres-006-'));
const project = 'gleb-006-' + copy.slice(-6).toLowerCase();
const finishRun = startSyntheticRun({ root, project, docker });
let passed = false;
let failure;
for (const path of ['.dockerignore','Dockerfile','compose.yaml','compose.migrations.yaml','compose.storage.yaml',
  'package.json','package-lock.json','src','public','db/migrations','infra/init-local-secrets.mjs','infra/init-roles.sql']) {
  const dst = resolve(copy, path);
  await mkdir(resolve(dst, '..'), { recursive: true });
  await cp(resolve(root, path), dst, { recursive: true, errorOnExist: true, force: false });
}
const compose = ['compose','-p',project,'-f','compose.yaml','-f','compose.migrations.yaml','-f','compose.storage.yaml'];
const run = (...args) => execFileSync(docker, [...compose, ...args], { cwd: copy, stdio: finishRun.stdio });
const sql = input => execFileSync(docker, [...compose, 'exec','-T','db','psql','-XAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','gleb'],
  { cwd: copy, input, encoding: 'utf8' }).trim();
const origin = 'http://127.0.0.1:41738';
const browser = await chromium.launch();
const context = await browser.newContext({ serviceWorkers: 'block' });
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
const page = await context.newPage();
const other = await context.newPage();
const row = (tab, text) => tab.locator('#list .contact').filter({ hasText: text });
const open = tab => tab.goto(origin);
async function create(tab, name, source) {
  await tab.locator('#addBtn').click();
  await tab.locator('#name').fill(name);
  await tab.locator('#source').fill(source);
  await tab.locator('#saveContact').click();
  await row(tab, name).waitFor();
}
async function send(tab, text) {
  await tab.locator('#draft').fill(text);
  await tab.locator('#sendButton').click();
  await tab.locator('.bubble-text').filter({ hasText: text }).last().waitFor();
}

finishRun.log('Synthetic 006 project:', project);
try {
  execFileSync(process.execPath, ['infra/init-local-secrets.mjs'], { cwd: copy, stdio: finishRun.stdio });
  run('run','--rm','migrate');
  run('up','--build','-d','--wait','app');
  await open(page);
  await create(page, 'Synthetic Alpha', 'Synthetic source');
  await page.locator('#back').click();
  const immediate = page.waitForResponse(response => response.url().endsWith('/draft')
    && response.request().method() === 'PATCH' && response.status() === 200);
  await create(page, 'Synthetic Beta', 'Second source');
  await page.locator('#draft').fill('Immediately after creation');
  await immediate;
  finishRun.log('006 F-05 immediately entered draft reached PostgreSQL.');
  await open(other);
  await row(other, 'Synthetic Alpha').click();
  await row(page, 'Synthetic Alpha').click();
  await Promise.all([send(other, 'first tab write'), send(page, 'second tab write')]);
  await other.locator('#nav [data-view="profile"]').click();
  await page.reload();
  await page.locator('#nav [data-view="chats"]').click();
  await row(page, 'Synthetic Alpha').click();
  await page.locator('.bubble-text').filter({ hasText: 'first tab write' }).waitFor();
  await page.locator('.bubble-text').filter({ hasText: 'second tab write' }).waitFor();
  finishRun.log('006 confirmed both cross-tab appends after reload.');

  const ids = await page.evaluate(async () => (await (await fetch('/api/v1/contacts')).json()).contacts
    .map(row => row.contact));
  const alpha = ids.find(c => c.name === 'Synthetic Alpha').id;
  const beta = ids.find(c => c.name === 'Synthetic Beta').id;
  async function draft(tab, id, text) {
    const saved = tab.waitForResponse(response => response.url().endsWith('/contacts/' + id + '/draft')
      && response.request().method() === 'PATCH' && response.status() === 200);
    await tab.locator('#draft').fill(text);
    await saved;
  }
  await draft(page, alpha, 'draft alpha');
  await row(page, 'Synthetic Beta').click();
  await page.waitForFunction(() => document.querySelector('#draft')?.value === 'Immediately after creation');
  await draft(page, beta, 'draft beta');
  await page.reload();
  await page.locator('#nav [data-view="chats"]').click();
  for (const [name,text] of [['Synthetic Alpha','draft alpha'],['Synthetic Beta','draft beta']]) {
    await row(page, name).click();
    await page.waitForFunction(text => document.querySelector('#draft')?.value === text, text);
  }
  assert.equal(sql('SELECT count(*) FROM gleb.drafts WHERE octet_length(body)>0;'), '2');
  await row(page, 'Synthetic Beta').click();
  await other.locator('#nav [data-view="chats"]').click();
  await row(other, 'Synthetic Beta').click();
  await Promise.all([page.waitForFunction(() => document.querySelector('#draft')?.value === 'draft beta'),
    other.waitForFunction(() => document.querySelector('#draft')?.value === 'draft beta')]);
  const firstDraft = Promise.withResolvers();
  const secondDraft = Promise.withResolvers();
  const pattern = '**/api/v1/contacts/' + beta + '/draft';
  await page.route(pattern, async route => { firstDraft.resolve(route); });
  await other.route(pattern, async route => { secondDraft.resolve(route); });
  await page.locator('#draft').fill('First competing input');
  const firstRequest = await firstDraft.promise;
  await other.locator('#draft').fill('Second competing input');
  await firstRequest.fulfill({ response: await firstRequest.fetch() });
  const secondRequest = await secondDraft.promise;
  const conflict = await secondRequest.fetch();
  assert.equal(conflict.status(), 409);
  await secondRequest.fulfill({ response: conflict });
  await other.getByRole('button', { name: 'Сохранить этот черновик вместо текущего' }).waitFor();
  await page.unroute(pattern);
  await other.unroute(pattern);
  await other.reload();
  await other.locator('#nav [data-view="chats"]').click();
  await row(other, 'Synthetic Beta').click();
  assert.equal(await other.locator('#draft').inputValue(), 'Second competing input');
  await other.getByRole('button', { name: 'Сохранить этот черновик вместо текущего' }).click();
  await other.getByRole('button', { name: 'Сохранить этот черновик вместо текущего' }).waitFor({ state: 'hidden' });
  await draft(other, beta, 'draft beta');
  finishRun.log('006 F-01 simultaneous competing drafts survived conflict and reload; explicit resolution persisted.');
  await page.locator('#nav [data-view="profile"]').click();
  await page.locator('#openProfile').click();
  await page.locator('#about').fill('Synthetic profile synchronized');
  await page.locator('#saveProfile').click();
  await page.locator('#profileStatus').filter({ hasText: 'Профиль сохранён' }).waitFor();
  const clean = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await clean.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const fresh = await clean.newPage();
    await open(fresh);
    await fresh.locator('#nav [data-view="profile"]').click();
    await fresh.locator('#openProfile').click();
    assert.equal(await fresh.locator('#about').inputValue(), 'Synthetic profile synchronized');
    await fresh.locator('#nav [data-view="chats"]').click();
    for (const [name,text] of [['Synthetic Alpha','draft alpha'],['Synthetic Beta','draft beta']]) {
      await row(fresh, name).click();
      await fresh.waitForFunction(text => document.querySelector('#draft')?.value === text, text);
    }
  } finally { await clean.close(); }
  await page.locator('#nav [data-view="chats"]').click();
  await other.locator('#nav [data-view="chats"]').click();
  finishRun.log('006 independent PostgreSQL drafts survived navigation and reload.');

  await row(page, 'Synthetic Alpha').click();
  await row(other, 'Synthetic Alpha').click();
  await Promise.all([page.locator('#config').click(), other.locator('#config').click()]);
  await page.locator('#name').fill('Synthetic Winner');
  await page.locator('#saveContact').click();
  await row(page, 'Synthetic Winner').waitFor();
  await other.locator('#name').fill('Synthetic Stale Edit');
  await other.locator('#saveContact').click();
  await other.locator('#contactPhotoStatus').filter({ hasText: 'другой вкладке' }).waitFor();
  assert.equal(await other.locator('#name').inputValue(), 'Synthetic Stale Edit');
  assert.equal(sql(`SELECT revision FROM gleb.contacts WHERE contact_id='${alpha}';`), '1');
  other.once('dialog', dialog => dialog.dismiss());
  await other.locator('#saveContact').click();
  assert.equal(sql(`SELECT revision FROM gleb.contacts WHERE contact_id='${alpha}';`), '1');
  other.once('dialog', dialog => dialog.accept());
  await other.locator('#saveContact').click();
  await row(other, 'Synthetic Stale Edit').waitFor();
  assert.equal(sql(`SELECT revision FROM gleb.contacts WHERE contact_id='${alpha}';`), '2');
  finishRun.log('006 revision conflict retained input and required an explicit new save.');

  const editBodies = [];
  await other.route('**/api/v1/contacts/' + alpha, async route => {
    if (route.request().method() !== 'PATCH') return route.continue();
    editBodies.push(route.request().postDataJSON());
    if (editBodies.length === 1) {
      assert.equal((await route.fetch()).status(), 200);
      await route.abort();
    } else await route.continue();
  });
  await other.locator('#config').click();
  await other.locator('#name').fill('Synthetic Retried Name');
  await other.locator('#saveContact').click();
  await other.locator('#contactPhotoStatus').filter({ hasText: 'Правки остались' }).waitFor();
  await page.evaluate(async id => {
    const { token } = await (await fetch('/api/v1/session')).json();
    const newer = await fetch('/api/v1/contacts/' + id, { method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Gleb-Token': token },
      body: JSON.stringify({ operationId: crypto.randomUUID(), name: 'Synthetic Latest Name', expectedRevision: 3 }) });
    if (newer.status !== 200) throw Error('Could not establish newer revision before recovery');
  }, alpha);
  await other.reload();
  await other.locator('#nav [data-view="chats"]').click();
  await row(other, 'Synthetic Latest Name').click();
  await other.locator('#config').click();
  assert.equal(await other.locator('#name').inputValue(), 'Synthetic Latest Name');
  await other.locator('#name').fill('Unsubmitted new edit');
  await other.getByRole('button', { name: 'Повторить исходное сохранение' }).click();
  await other.locator('#contactPhotoStatus').filter({ hasText: 'Исходная операция подтверждена' }).waitFor();
  assert.equal(await other.locator('#name').inputValue(), 'Unsubmitted new edit');
  await other.locator('#cancel').click();
  assert.deepEqual(editBodies[0], editBodies[1]);
  assert.equal(sql(`SELECT revision FROM gleb.contacts WHERE contact_id='${alpha}';`), '4');
  assert.equal(await row(other, 'Synthetic Latest Name').count(), 1);
  assert.equal(sql(`SELECT count(*) FROM gleb.operations WHERE operation_id='${editBodies[0].operationId}';`), '1');
  finishRun.log('006 PATCH replay retained the original request and left the newer confirmed revision visible.');

  const requestBodies = [];
  await other.route('**/api/v1/contacts/' + alpha + '/messages', async route => {
    const body = route.request().postDataJSON();
    requestBodies.push(body);
    if (requestBodies.length === 1) {
      const response = await route.fetch();
      assert.equal(response.status(), 201);
      await route.abort(); // Commit happened; browser receives no response.
    } else await route.continue();
  });
  await draft(other, alpha, 'retry original');
  await other.locator('#sendButton').click();
  await other.locator('#toast').filter({ hasText: 'Текст остался' }).waitFor();
  assert.equal(await other.locator('#draft').inputValue(), 'retry original');
  await other.evaluate(() => sessionStorage.clear());
  await other.reload();
  await other.locator('#nav [data-view="chats"]').click();
  await row(other, 'Synthetic Latest Name').click();
  const replay = other.waitForResponse(response => response.url().endsWith('/messages')
    && response.request().method() === 'POST' && response.status() === 200);
  await other.getByRole('button', { name: 'Повторить исходное сообщение' }).click();
  await replay;
  assert.deepEqual(requestBodies[0], requestBodies[1]);
  assert.equal(sql(`SELECT count(*) FROM gleb.operations WHERE operation_id='${requestBodies[0].operationId}';`), '1');
  assert.equal(sql(`SELECT count(*) FROM gleb.messages WHERE contact_id='${alpha}';`), '3');
  assert.equal(sql(`SELECT encode(body,'hex') FROM gleb.drafts WHERE contact_id='${alpha}';`),
    Buffer.from('retry original', 'utf16le').toString('hex'));
  finishRun.log('006 response loss and reload reused the original POST body and operation ID.');
  finishRun.log('006 F-05 same-text server draft remained intact after original-owner consumption and cross-owner recovery.');

  sql(`INSERT INTO gleb.messages(account_id,contact_id,message_id,sequence,role,body,sent_at_ms)
    SELECT account_id,contact_id,gen_random_uuid(),s,decode('7500','hex'),decode(repeat('4100',800),'hex'),0
    FROM gleb.contacts CROSS JOIN generate_series(4,1003) s WHERE contact_id='${alpha}';`);
  const workload = await other.evaluate(async id => {
    const { token } = await (await fetch('/api/v1/session')).json();
    const base = '/api/v1/contacts/' + id;
    const reads = [], writes = [], replay = [];
    async function timed(list, action) {
      const start = performance.now();
      const result = await action();
      list.push(performance.now()-start);
      return result;
    }
    const write = body => fetch(base + '/messages', { method:'POST', headers:{ 'Content-Type':'application/json','X-Gleb-Token':token }, body });
    const snapshot = await (await fetch(base + '/page')).json();
    const work = (async () => {
      for (let i=0;i<20;i++) {
        const body = JSON.stringify({ operationId: crypto.randomUUID(), text: 'W'.repeat(800) });
        if ((await timed(writes, () => write(body))).status !== 201) throw Error('write failed');
        if ((await timed(replay, () => write(body))).status !== 200) throw Error('replay failed');
      }
    })();
    const traversed = [...snapshot.messages];
    let before = snapshot.before;
    while (before !== null) {
      const older = await (await fetch(base + '/page?before=' + before)).json();
      traversed.unshift(...older.messages);
      before = older.before;
    }
    if (traversed.length !== 1003 || new Set(traversed.map(message => message.id)).size !== 1003 ||
      traversed.some((message, index) => message.sequence !== index + 1)) throw Error('incomplete traversal');
    for (let i=0;i<30;i++) {
      const response = await timed(reads, async () => (await fetch(base + '/page')).json());
      if (response.messages.length !== 50 || !response.before) throw Error('unbounded or incomplete page');
      const older = await (await fetch(base + '/page?before=' + response.before)).json();
      if (older.messages.length !== 50 || older.messages.at(-1).sequence >= response.before) throw Error('bad cursor');
    }
    await work;
    const p95 = values => +values.sort((a,b)=>a-b)[Math.ceil(values.length*0.95)-1].toFixed(2);
    return { pageReads: reads.length, writeCount: writes.length, replayCount: replay.length,
      readP95Ms: p95(reads), writeP95Ms: p95(writes), replayP95Ms: p95(replay) };
  }, alpha);
  finishRun.log('006 bounded same-contact workload:', JSON.stringify(workload));
  finishRun.log('006 F-04 traversed all 1003 initial messages exactly once during concurrent appends and replays.');
  const counts = [0, 1, 49, 50, 51, 100, 101];
  const edges = await other.evaluate(async sizes => {
    const { token } = await (await fetch('/api/v1/session')).json();
    const headers = { 'Content-Type': 'application/json', 'X-Gleb-Token': token };
    const contacts = [];
    for (const size of sizes) {
      const id = crypto.randomUUID();
      const path = '/api/v1/contacts/' + id;
      const response = await fetch(path, { method: 'POST', headers,
        body: JSON.stringify({ operationId: crypto.randomUUID(), name: 'Synthetic boundary ' + size, expectedRevision: 0 }) });
      if (!response.ok) throw Error('Could not create pagination fixture');
      contacts.push(id);
    }
    return contacts;
  }, counts);
  for (const [i, id] of edges.entries()) {
    sql(`INSERT INTO gleb.messages(account_id,contact_id,message_id,sequence,role,body,sent_at_ms)
      SELECT account_id,contact_id,gen_random_uuid(),s,decode('7500','hex'),decode('4100','hex'),0
      FROM gleb.contacts CROSS JOIN generate_series(1,${counts[i]}) s WHERE contact_id='${id}';`);
  }
  const traversals = await other.evaluate(async contacts => {
    const result = [];
    for (const id of contacts) {
      const path = '/api/v1/contacts/' + id + '/page';
      let before = null;
      const rows = [];
      do {
        const page = await (await fetch(path + (before === null ? '' : '?before=' + before))).json();
        rows.unshift(...page.messages);
        before = page.before;
      } while (before !== null);
      if (new Set(rows.map(message => message.id)).size !== rows.length ||
        rows.some((message, index) => message.sequence !== index + 1)) throw Error('invalid traversal');
      result.push(rows.length);
    }
    return result;
  }, edges);
  assert.deepEqual(traversals, counts);
  finishRun.log('006 F-04 exact cursor traversal sizes:', counts.join(', '));

  const betaMessages = '**/api/v1/contacts/' + beta + '/messages';
  await Promise.all([row(page, 'Synthetic Beta').click(), row(other, 'Synthetic Beta').click()]);
  const operationIds = new Set();
  for (const [left, right] of [['identical synthetic', 'identical synthetic'], ['first independent', 'second independent']]) {
    const first = Promise.withResolvers();
    const second = Promise.withResolvers();
    await page.route(betaMessages, route => first.resolve(route), { times: 1 });
    await other.route(betaMessages, route => second.resolve(route), { times: 1 });
    const sends = Promise.all([send(page, left), send(other, right)]);
    const requests = await Promise.all([first.promise, second.promise]);
    for (const route of requests) operationIds.add(route.request().postDataJSON().operationId);
    await Promise.all(requests.map(route => route.continue()));
    await sends;
  }
  assert.equal(operationIds.size, 4);
  assert.equal(sql(`SELECT count(*) FROM gleb.messages WHERE contact_id='${beta}';`), '4');
  finishRun.log('006 F-03 gated identical and different browser sends committed four distinct operation IDs and messages.');

  const creation = [];
  await other.route(/\/api\/v1\/contacts\/[0-9a-f-]+$/, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    creation.push([route.request().url(), route.request().postDataJSON()]);
    if (creation.length === 1) {
      assert.equal((await route.fetch()).status(), 200);
      await route.abort();
    } else await route.continue();
  });
  await other.locator('#addBtn').click();
  await other.locator('#name').fill('Synthetic recoverable creation');
  await other.locator('#saveContact').click();
  await other.locator('#contactPhotoStatus').filter({ hasText: 'Правки остались' }).waitFor();
  await other.reload();
  await other.locator('[data-view="chats"]').click();
  await other.locator('#addBtn').click();
  await other.locator('#name').fill('Synthetic updated after recovery');
  await other.getByRole('button', { name: 'Повторить исходное сохранение' }).click();
  await other.locator('#contactPhotoStatus').filter({ hasText: 'Исходная операция подтверждена' }).waitFor();
  assert.equal(await other.locator('#name').inputValue(), 'Synthetic updated after recovery');
  await other.locator('#saveContact').click();
  await row(other, 'Synthetic updated after recovery').waitFor();
  assert.deepEqual(creation[0], creation[1]);
  assert.equal(creation.length, 2);
  const recoveredId = creation[0][0].split('/').at(-1);
  assert.equal(sql(`SELECT revision FROM gleb.contacts WHERE contact_id='${recoveredId}';`), '1');
  assert.equal(sql(`SELECT count(*) FROM gleb.operations WHERE operation_id='${creation[0][1].operationId}';`), '1');
  finishRun.log('006 F-03 recovered contact creation retained UUID, request and later edits; subsequent save updated the same contact.');

  await page.locator('#back').click();
  await create(page, 'Synthetic typing', 'Typing fixture');
  const typing = (await page.evaluate(async () => (await (await fetch('/api/v1/contacts')).json()).contacts))
    .find(row => row.contact.name === 'Synthetic typing').contact.id;
  const prefixReady = Promise.withResolvers();
  const releasePrefix = Promise.withResolvers();
  await page.route('**/api/v1/contacts/' + typing + '/draft', async route => {
    if (route.request().postDataJSON().text !== 'prefix') return route.continue();
    const response = await route.fetch();
    prefixReady.resolve();
    await releasePrefix.promise;
    await route.fulfill({ response });
  });
  await page.locator('#draft').fill('prefix');
  await prefixReady.promise;
  await page.locator('#draft').fill('complete draft');
  releasePrefix.resolve();
  await page.waitForFunction(async id => (await (await fetch('/api/v1/contacts/' + id + '/page')).json()).draft === 'complete draft', typing);
  await page.unroute('**/api/v1/contacts/' + typing + '/draft');
  const sendReady = Promise.withResolvers();
  const releaseSend = Promise.withResolvers();
  await page.route('**/api/v1/contacts/' + typing + '/messages', async route => {
    const response = await route.fetch();
    sendReady.resolve();
    await releaseSend.promise;
    await route.fulfill({ response });
  });
  await page.locator('#sendButton').click();
  await sendReady.promise;
  await page.locator('#draft').fill('independent input after send');
  releaseSend.resolve();
  await page.locator('.bubble-text').filter({ hasText: 'complete draft' }).waitFor();
  await page.waitForFunction(async id => (await (await fetch('/api/v1/contacts/' + id + '/page')).json()).draft === 'independent input after send', typing);
  assert.equal(await page.locator('#draft').inputValue(), 'independent input after send');
  await page.locator('#back').click();
  finishRun.log('006 UI-004 ordinary typing advanced a verified draft base and a send preserved newer input.');
  passed = true;
} catch (error) {
  failure = error;
  throw error;
} finally {
  await browser.close();
  const stopped = spawnSync(docker, [...compose,'stop','app','db'], { cwd: copy, stdio: finishRun.stdio });
  if (stopped.status !== 0) process.exitCode = 1;
  finishRun(passed && stopped.status === 0, failure);
}
