import { test, expect, open, stored } from '../helpers/server.ts';
import { sample } from '../fixtures/state.ts';

test('F-02 serializes simultaneous messages and field-scoped stale profile edits', async ({ context, page }, info) => {
  test.skip(info.project.name !== 'modular', 'Modular coordination contract');
  await open(page, JSON.stringify(sample));
  const second = await context.newPage();
  await open(second);
  const stale = await context.newPage();
  await open(stale);
  const staleReader = await context.newPage();
  await open(staleReader);
  await stale.locator('[data-view="profile"]').click();
  await stale.locator('#openProfile').click();
  await stale.locator('#about').fill('Edited in the stale tab');
  for (const [tab, text] of [[page, 'First overlapping write'], [second, 'Second overlapping write']] as const) {
    await tab.locator('button[data-contact-id="c_alpha"]').click();
    await tab.locator('#draft').fill(text);
  }
  await Promise.all([page.locator('#sendButton').click(), second.locator('#sendButton').click()]);
  await expect.poll(async () => JSON.parse((await stored(page))!).contacts[0].messages.length).toBe(5);
  await stale.locator('#saveProfile').click();
  await expect(stale.locator('#profileStatus')).toContainText('Профиль сохранён');
  const result = JSON.parse((await stored(stale))!);
  expect(result.profile.about).toBe('Edited in the stale tab');
  expect(result.contacts[0].messages.slice(-2).map((message: { text: string }) => message.text).sort())
    .toEqual(['First overlapping write', 'Second overlapping write']);
  await staleReader.locator('button[data-contact-id="c_alpha"]').click();
  await expect(staleReader.locator('.bubble-text')).toHaveCount(5);
});

test('F-09 malformed health and unconfirmed persistent readiness prevent browser writes', async ({ page }, info) => {
  test.skip(info.project.name !== 'modular', 'Modular coordination contract');
  let health: { status: string; storage: string; syntheticCompatibility?: boolean } = { status: 'ok', storage: 'unknown' };
  await page.route('**/api/v1/health', route => route.fulfill({ json: health }));
  await page.route('**/api/v1/ready', route => route.fulfill({ json: { status: 'unready', storage: 'unavailable' } }));
  const raw = JSON.stringify(sample);
  await open(page, raw);
  await expect(page.locator('#retryStartup')).toBeVisible();
  await expect(page.locator('#addBtn')).toBeDisabled();
  expect(await stored(page)).toBe(raw);
  health = { status: 'ok', storage: 'configured' };
  await page.locator('#retryStartup').click();
  await expect(page.locator('#retryStartup')).toBeVisible();
  expect(await stored(page)).toBe(raw);
  health = { status: 'ok', storage: 'unavailable' };
  await page.locator('#retryStartup').click();
  await expect(page.locator('#retryStartup')).toBeVisible();
  expect(await stored(page)).toBe(raw);
  health = { status: 'ok', storage: 'unavailable', syntheticCompatibility: true };
  await page.locator('#retryStartup').click();
  await expect(page.locator('button[data-contact-id="c_alpha"]')).toBeVisible();
  expect(await stored(page)).toBe(raw);
});

test('F-04 initial range, send acknowledgement and stale older-page failure reconcile independently', async ({ page }, info) => {
  test.skip(info.project.name !== 'modular', 'Modular coordination contract');
  const contact = { id: 'one', name: 'Synthetic range', revision: 0 };
  const other = { id: 'two', name: 'Other contact', revision: 0 };
  const message = (sequence: number) => ({ id: 'm' + sequence, sequence, role: 'user', text: 'message ' + sequence });
  const messages = Array.from({ length: 50 }, (_, index) => message(51 + index));
  const initial = Promise.withResolvers<void>();
  const writing = Promise.withResolvers<void>();
  const older = Promise.withResolvers<void>();
  let latestRequests = 0;
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/health')) return route.fulfill({ json: { status: 'ok', storage: 'configured' } });
    if (url.pathname.endsWith('/ready')) return route.fulfill({ json: { status: 'ready', storage: 'available' } });
    if (url.pathname.endsWith('/session')) return route.fulfill({ json: { token: 'synthetic' } });
    if (url.pathname.endsWith('/preferences')) return route.fulfill({ json: { preferences: {} } });
    if (url.pathname.endsWith('/contacts')) return route.fulfill({ json: { contacts: [
      { contact, messages: [message(100)] }, { contact: other, messages: [] },
    ] } });
    if (url.pathname.endsWith('/messages')) {
      await writing.promise;
      return route.fulfill({ json: { message: message(101) } });
    }
    if (url.pathname.endsWith('/draft')) return route.fulfill({ json: { text: route.request().postDataJSON().text } });
    if (url.pathname.endsWith('/two/page')) {
      return route.fulfill({ json: { contact: other, draft: '', before: null, messages: [] } });
    }
    if (url.search) {
      await older.promise;
      return route.fulfill({ json: { invalid: true } });
    }
    latestRequests++;
    await initial.promise;
    return route.fulfill({ json: { contact, draft: '', before: 51, messages } });
  });
  await open(page);
  const alpha = page.locator('button[data-contact-id="one"]');
  await alpha.click();
  await page.locator('#draft').fill('message 101');
  const posted = page.waitForRequest(request => request.url().endsWith('/messages'));
  await page.locator('#sendButton').click();
  await posted;
  await page.locator('#back').click();
  await alpha.click();
  writing.resolve();
  await expect(page.locator('.bubble-text')).toHaveText(['message 101']);
  await expect(page.locator('#draft')).toHaveValue('');
  initial.resolve();
  await expect(page.locator('.bubble-text')).toHaveCount(51);
  expect(latestRequests).toBeGreaterThanOrEqual(2);
  const paging = page.waitForRequest(request => request.url().includes('before=51'));
  await page.getByRole('button', { name: 'Показать предыдущие сообщения' }).click();
  await paging;
  await page.locator('button[data-contact-id="two"]').click();
  older.resolve();
  await expect(page.locator('#toast')).toHaveText('');
  await expect(page.locator('#noMessages')).toBeVisible();
});

test('F-04 empty snapshot recovery preserves focused composer and reconciles the preview', async ({ page }, info) => {
  test.skip(info.project.name !== 'modular', 'Modular coordination contract');
  const contact = { id: 'one', name: 'Initially empty', revision: 0 };
  const message = (sequence: number) => ({ id: 'm' + sequence, sequence, role: 'user', text: 'message ' + sequence });
  const initial = Promise.withResolvers<void>();
  const incoming = Promise.withResolvers<void>();
  let latest = 0;
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/health')) return route.fulfill({ json: { status: 'ok', storage: 'configured' } });
    if (url.pathname.endsWith('/ready')) return route.fulfill({ json: { status: 'ready', storage: 'available' } });
    if (url.pathname.endsWith('/session')) return route.fulfill({ json: { token: 'synthetic' } });
    if (url.pathname.endsWith('/preferences')) return route.fulfill({ json: { preferences: {} } });
    if (url.pathname.endsWith('/contacts')) return route.fulfill({ json: { contacts: [{ contact, messages: [] }] } });
    if (url.pathname.endsWith('/messages')) return route.fulfill({ json: { message: message(101) } });
    if (url.pathname.endsWith('/draft')) return route.fulfill({ json: { text: route.request().postDataJSON().text } });
    if (!url.search && ++latest === 1) {
      await initial.promise;
      return route.fulfill({ json: { contact, messages: [], before: null, draft: '' } });
    }
    await incoming.promise;
    const before = Number(url.searchParams.get('before') ?? 103);
    const first = Math.max(1, before - 50);
    const messages = Array.from({ length: before - first }, (_, index) => message(first + index));
    return route.fulfill({ json: { contact, messages, before: first > 1 ? first : null, draft: '' } });
  });
  await open(page);
  const row = page.locator('button[data-contact-id="one"]');
  await row.click();
  await page.locator('#draft').fill('message 101');
  await page.locator('#sendButton').click();
  await expect(page.locator('.bubble-text')).toHaveText(['message 101']);
  await page.locator('#draft').fill('new unsent edit');
  await page.locator('#draft').evaluate((draft: HTMLTextAreaElement) => draft.setSelectionRange(1, 4));
  initial.resolve();
  incoming.resolve();
  await expect(page.locator('.bubble-text')).toHaveCount(102);
  await expect(row).toContainText('message 102');
  await expect(page.locator('#draft')).toBeFocused();
  expect(await page.locator('#draft').evaluate((draft: HTMLTextAreaElement) => [draft.value, draft.selectionStart, draft.selectionEnd]))
    .toEqual(['new unsent edit', 1, 4]);
});

test('F-06 profile reversal while PUT is in flight survives a reload', async ({ page }, info) => {
  test.skip(info.project.name !== 'modular', 'Modular coordination contract');
  let confirmed = 'old';
  const entered = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/health')) return route.fulfill({ json: { status: 'ok', storage: 'configured' } });
    if (path.endsWith('/ready')) return route.fulfill({ json: { status: 'ready', storage: 'available' } });
    if (path.endsWith('/session')) return route.fulfill({ json: { token: 'synthetic' } });
    if (path.endsWith('/contacts')) return route.fulfill({ json: { contacts: [] } });
    if (route.request().method() === 'PUT') {
      const { values, expected } = route.request().postDataJSON();
      expect(expected.about).toBe(confirmed);
      if (values.about === 'first') {
        entered.resolve();
        await release.promise;
      }
      confirmed = values.about;
    }
    return route.fulfill({ json: { preferences: { about: confirmed } } }).catch(() => {});
  });
  await open(page);
  await page.locator('[data-view="profile"]').click();
  await page.locator('#openProfile').click();
  await page.locator('#about').fill('first');
  await page.locator('#saveProfile').click();
  await entered.promise;
  await expect(page.locator('#profileStatus')).toContainText('Сохранение');
  await expect(page.locator('#reconcilePreferences')).toBeVisible();
  await page.locator('#about').fill('old');
  await page.locator('#saveProfile').click();
  await expect.poll(() => page.evaluate(async () => {
    const modulePath = '/js/recovery-store.js';
    const store = await (await import(modulePath)).openRecoveryStore();
    try {
      const entries = await store.transaction(['mutations'], 'readonly', (tx: {
        all: (name: string) => Promise<{ value: string; state: string }[]>;
      }) => tx.all('mutations'));
      return entries.map((entry: { value: string; state: string }) => [entry.value, entry.state]).sort();
    } finally { store.close(); }
  })).toEqual([['first', 'dispatching'], ['old', 'queued']]);
  await page.reload({ waitUntil: 'commit' });
  release.resolve();
  await page.locator('[data-view="profile"]').click();
  await page.locator('#openProfile').click();
  await expect(page.locator('#about')).toHaveValue('old');
  expect(confirmed).toBe('old');
});
