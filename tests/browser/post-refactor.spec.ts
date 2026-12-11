import type { Page } from '@playwright/test';
import { expect, open, test } from '../helpers/server.ts';

async function persistent(page: Page, api: (path: URL, method: string, input: any) => unknown | Promise<unknown>) {
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const input = route.request().postDataJSON();
    const common: Record<string, unknown> = {
      '/api/v1/health': { status: 'ok', storage: 'configured' },
      '/api/v1/ready': { status: 'ready', storage: 'available' },
      '/api/v1/session': { token: 'synthetic' },
    };
    const result = common[url.pathname] ?? await api(url, method, input);
    await route.fulfill({ json: result });
  });
  await open(page);
}

test('UI-001 normal editing keeps recovery contextual and settings can inspect a fresh journal', async ({ page }) => {
  const contact = { id: 'one', name: 'Synthetic contact', revision: 0 };
  await persistent(page, url => url.pathname.endsWith('/contacts') ? { contacts: [{ contact, messages: [] }] }
    : url.pathname.endsWith('/page') ? { contact, messages: [], before: null, draft: '' } : { preferences: {} });
  const reread = page.getByRole('button', { name: 'Перечитать записи восстановления' });
  await page.locator('button[data-contact-id="one"]').click();
  await expect(page.locator('#noMessages')).toBeVisible();
  await expect(reread).toHaveCount(0);
  await page.locator('#config').click();
  await expect(page.locator('#saveContact')).toBeVisible();
  await expect(reread).toHaveCount(0);
  await page.reload();
  await page.locator('#nav [data-view="profile"]').click();
  await page.locator('#inspectPendingChanges').click();
  await expect(page.locator('#pendingChangesStatus')).toHaveText('Нет изменений, ожидающих проверки.');
});

for (const width of [320, 390]) {
  test('UI-002 settings options stay below their labels at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 750 });
    await persistent(page, url => url.pathname.endsWith('/contacts') ? { contacts: [] } : { preferences: {} });
    await page.locator('#nav [data-view="profile"]').click();
    for (const scale of ['90', '100', '110', '120', '130']) {
      await page.evaluate(scale => {
        document.documentElement.dataset.scale = scale;
        document.documentElement.style.setProperty('--ui-scale', String(Number(scale) / 100));
      }, scale);
      const options = await page.locator('.settings-choice').evaluateAll(groups => groups.map(group => {
        const label = group.previousElementSibling!;
        const range = document.createRange();
        range.selectNodeContents(label);
        const bounds = range.getBoundingClientRect();
        const control = group.getBoundingClientRect();
        return bounds.bottom <= control.top + 1 && control.right <= innerWidth;
      }));
      expect(options).toEqual([true, true]);
    }
  });
}

test('F-12 stale journal reread reveals the original send recovery without resubmitting', async ({ page }) => {
  const contact = { id: 'one', name: 'Synthetic journal', revision: 0 };
  const sends: string[] = [];
  await persistent(page, (url, method, input) => {
    if (url.pathname.endsWith('/contacts')) return { contacts: [{ contact, messages: [] }] };
    if (url.pathname.endsWith('/page')) return { contact, messages: [], before: null, draft: '' };
    if (method === 'POST') { sends.push(input.operationId); return { unknown: true }; }
    if (method === 'PATCH') return { text: input.text };
    return { preferences: {} };
  });
  await page.locator('button[data-contact-id="one"]').click();
  await expect(page.locator('#noMessages')).toBeVisible();
  await page.evaluate(() => {
    const all = IDBObjectStore.prototype.getAll;
    Object.assign(window, { restoreSyntheticRead: () => { IDBObjectStore.prototype.getAll = all; } });
    IDBObjectStore.prototype.getAll = function () {
      if (this.name === 'mutations' && this.transaction.mode === 'readonly') throw Error('Synthetic stale journal');
      return all.call(this);
    };
  });
  await page.locator('#draft').fill('Read this journal');
  await page.locator('#sendButton').click();
  await expect.poll(() => sends.length).toBe(1);
  const reread = page.getByRole('button', { name: 'Перечитать записи восстановления' });
  await expect(reread).toBeVisible();
  await page.evaluate(() => (window as unknown as { restoreSyntheticRead: () => void }).restoreSyntheticRead());
  await reread.click();
  await expect(page.getByRole('button', { name: 'Повторить исходное сообщение: Read this journal' })).toBeVisible();
  expect(sends).toHaveLength(1);
});

test('F-04 cross-tab completion invalidates the visible authoritative history', async ({ context, page }) => {
  const contact = { id: 'one', name: 'Synthetic history', revision: 0 };
  let messages: object[] = [];
  await persistent(page, url => url.pathname.endsWith('/contacts') ? { contacts: [{ contact, messages: messages.slice(-1) }] }
    : url.pathname.endsWith('/page') ? { contact, messages, draft: '', before: null } : { preferences: {} });
  await page.locator('button[data-contact-id="one"]').click();
  await expect(page.locator('#noMessages')).toBeVisible();
  messages = [{ id: 'm', sequence: 1, role: 'user', text: 'Confirmed in another tab' }];
  const other = await context.newPage();
  await open(other);
  await other.evaluate(() => {
    const notifications = new BroadcastChannel('gleb-recovery-changes');
    notifications.postMessage({ kind: 'confirmed', scope: 'send:one' });
    notifications.close();
  });
  await expect(page.locator('.bubble-text')).toHaveText('Confirmed in another tab', { timeout: 3500 });
});

test('F-04 a late summary during receipt completion triggers a follow-up fetch', async ({ page }) => {
  const contact = { id: 'one', name: 'Synthetic history', revision: 0 };
  const first = { id: 'a', sequence: 1, role: 'user', text: 'First confirmed' };
  const second = { id: 'b', sequence: 2, role: 'user', text: 'Late summary' };
  const summaryStarted = Promise.withResolvers<void>();
  const releaseSummary = Promise.withResolvers<void>();
  let lists = 0;
  let pages = 0;
  await page.route('**/seed', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://127.0.0.1:41740/seed');
  await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const { openRecoveryStore } = await import(repository);
    const store = await openRecoveryStore();
    await store.transaction(['mutations'], 'readwrite', (tx: { put: (...args: unknown[]) => Promise<unknown> }) =>
      tx.put('mutations', 'receipt', { id: 'receipt', scope: 'send:one', state: 'confirmed', applied: false,
        receipt: { message: { id: 'a', sequence: 1, role: 'user', text: 'First confirmed' } } }));
    store.close();
  });
  await page.route('**/js/app.js', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const original = 'for (const entry of receipts) await backend.applied(entry.id, entry.receipt);';
    expect(source).toContain(original);
    await route.fulfill({ response, body: source.replace(original,
      'if (receipts.length) await new Promise(resolve => { window.releaseSyntheticReceipt = resolve; }); ' + original) });
  });
  await persistent(page, async url => {
    if (url.pathname.endsWith('/contacts')) {
      if (++lists === 1) return { contacts: [{ contact, messages: [first] }] };
      summaryStarted.resolve();
      await releaseSummary.promise;
      return { contacts: [{ contact, messages: [second] }] };
    }
    if (url.pathname.endsWith('/page')) return { contact, messages: ++pages === 1 ? [first] : [first, second],
      draft: '', before: null };
    return { preferences: {} };
  });
  await page.locator('button[data-contact-id="one"]').waitFor();
  await page.locator('[data-view="chats"]').click();
  await summaryStarted.promise;
  await page.locator('button[data-contact-id="one"]').click();
  await page.waitForFunction(() => 'releaseSyntheticReceipt' in window);
  releaseSummary.resolve();
  await expect(page.locator('button[data-contact-id="one"]')).toContainText('Late summary');
  await page.evaluate(() => (window as unknown as { releaseSyntheticReceipt: () => void }).releaseSyntheticReceipt());
  await expect(page.locator('.bubble-text')).toHaveText(['First confirmed', 'Late summary'], { timeout: 3500 });
  expect(pages).toBe(2);
});

test('F-12 a failed profile enqueue can be retried without changing the form', async ({ page }) => {
  let preferences = { about: '' };
  await persistent(page, (url, method, input) => {
    if (url.pathname.endsWith('/contacts')) return { contacts: [] };
    if (method === 'PUT') preferences = { ...preferences, ...input.values };
    return { preferences };
  });
  await page.locator('[data-view="profile"]').click();
  await page.locator('#openProfile').click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'mutations' && value.scope === 'preference') {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic quota failure', 'QuotaExceededError');
      }
      return put.call(this, value, key);
    };
  });
  await page.locator('#about').fill('Durable on retry');
  await page.locator('#saveProfile').click();
  await expect(page.locator('#profileStatus')).toContainText('Правки остались');
  await page.locator('#saveProfile').click();
  await expect(page.locator('#profileStatus')).toHaveText('Профиль сохранён.', { timeout: 3500 });
  expect(preferences.about).toBe('Durable on retry');
});

test('F-05 the composer retains a new synchronized draft matching a historical send', async ({ page }) => {
  const contact = { id: 'one', name: 'Synthetic draft versions', revision: 0 };
  const message = { id: 'm', sequence: 1, role: 'user', text: 'Repeated text' };
  await page.route('**/seed', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://127.0.0.1:41740/seed');
  await page.evaluate(async message => {
    const repository = '/js/recovery-store.js';
    const { openRecoveryStore } = await import(repository);
    const store = await openRecoveryStore();
    await store.transaction(['mutations'], 'readwrite', (tx: { put: (...args: unknown[]) => Promise<unknown> }) =>
      tx.put('mutations', 'sent', { id: 'sent', scope: 'send:one', state: 'confirmed', applied: true, receipt: { message } }));
    store.close();
  }, message);
  let draft = '';
  await persistent(page, (url, method, input) => {
    if (url.pathname.endsWith('/contacts')) return { contacts: [{ contact, messages: [message] }] };
    if (url.pathname.endsWith('/page')) return { contact, messages: [message], before: null, draft };
    if (method === 'PATCH') { draft = input.text; return { text: draft }; }
    return { preferences: {} };
  });
  const chat = page.locator('button[data-contact-id="one"]');
  await chat.click();
  await expect(page.locator('.bubble-text')).toHaveText(message.text);
  await page.locator('#draft').fill(message.text);
  await expect.poll(() => draft).toBe(message.text);
  await page.locator('#back').click();
  await chat.click();
  await expect(page.locator('#draft')).toHaveValue(message.text);
  await expect(page.locator('#sendButton')).not.toHaveAttribute('inert');
});

for (const online of [true, false]) {
  test('F-06 discard reconciles the visible theme after a lost PUT response, online=' + online, async ({ page }) => {
    let theme = 'light';
    let offline = false;
    await persistent(page, (url, method, input) => {
      if (url.pathname.endsWith('/contacts')) return { contacts: [] };
      if (method === 'PUT') {
        theme = input.values.theme;
        offline = true;
        return { unknown: true };
      }
      return offline ? { unknown: true } : { preferences: { theme } };
    });
    await page.locator('[data-view="profile"]').click();
    await page.locator('input[name="theme"][value="dark"]').check();
    await expect(page.locator('#preferenceStatus')).toContainText('не подтверждён');
    offline = !online;
    let dialog = 0;
    page.on('dialog', async prompt => { if (++dialog === 1) await prompt.dismiss(); else await prompt.accept(); });
    await page.locator('#reconcilePreferences').click();
    if (!online) {
      await expect(page.locator('#preferenceStatus')).toContainText('Текущие настройки не подтверждены');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      offline = false;
      await page.locator('#reconcilePreferences').click();
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('input[name="theme"][value="dark"]')).toBeChecked();
    expect(dialog).toBe(2);
  });
}

test('F-12 overlapping failed profile enqueues do not suppress a later identical intention', async ({ page }) => {
  let preferences = { about: '' };
  await persistent(page, (url, method, input) => {
    if (url.pathname.endsWith('/contacts')) return { contacts: [] };
    if (method === 'PUT') preferences = { ...preferences, ...input.values };
    return { preferences };
  });
  await page.locator('[data-view="profile"]').click();
  await page.locator('#openProfile').click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    let remaining = 2;
    IDBObjectStore.prototype.put = function (value, key) {
      if (remaining && this.name === 'mutations' && value.scope === 'preference') {
        if (!--remaining) IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic quota failure', 'QuotaExceededError');
      }
      return put.call(this, value, key);
    };
    const about = document.querySelector<HTMLTextAreaElement>('#about')!;
    const save = document.querySelector<HTMLButtonElement>('#saveProfile')!;
    about.value = 'first';
    save.click();
    about.value = 'second';
    save.click();
  });
  await expect(page.locator('#profileStatus')).toContainText('Правки остались');
  await page.locator('#about').fill('first');
  await page.locator('#saveProfile').click();
  await expect(page.locator('#profileStatus')).toHaveText('Профиль сохранён.', { timeout: 3500 });
  expect(preferences.about).toBe('first');
});

test('F-12 failed local draft persistence is retried by the visible recovery action', async ({ page }) => {
  const contact = { id: 'one', name: 'Synthetic draft', revision: 0 };
  let written = '';
  await persistent(page, (url, method, input) => {
    if (url.pathname.endsWith('/contacts')) return { contacts: [{ contact, messages: [] }] };
    if (url.pathname.endsWith('/page')) return { contact, messages: [], before: null, draft: '' };
    if (method === 'PATCH') { written = input.text; return { text: written }; }
    return { preferences: {} };
  });
  await page.locator('button[data-contact-id="one"]').click();
  await expect(page.locator('#noMessages')).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    Object.assign(window, { restoreSyntheticPut: () => { IDBObjectStore.prototype.put = put; } });
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'drafts') throw new DOMException('Synthetic quota failure', 'QuotaExceededError');
      return put.call(this, value, key);
    };
  });
  await page.locator('#draft').fill('Still editable');
  const retry = page.getByRole('button', { name: 'Повторить сохранение черновика' });
  await expect(retry).toBeVisible({ timeout: 3500 });
  await page.evaluate(() => (window as unknown as { restoreSyntheticPut: () => void }).restoreSyntheticPut());
  await retry.click();
  await expect.poll(() => written).toBe('Still editable');
  await expect(page.locator('#draft')).toHaveValue('Still editable');
});

test('F-03 recovered creation exposes recovery for an uncertain edit of the bound UUID', async ({ page }) => {
  let contact: any;
  const requests: string[] = [];
  let dropped = true;
  await persistent(page, (url, method, input) => {
    if (url.pathname.endsWith('/contacts')) return { contacts: [] };
    if (url.pathname.endsWith('/preferences')) return { preferences: {} };
    if (method === 'POST') {
      const id = url.pathname.split('/').at(-1);
      contact ??= { id, revision: 0, name: input.name, details: input.details };
      if (dropped) { dropped = false; return { unknown: true }; }
      return { contact };
    }
    if (method === 'PATCH') { requests.push(url.pathname); return { unknown: true }; }
    return { contact, messages: [], draft: '', before: null };
  });
  await page.locator('#addBtn').click();
  await page.locator('#name').fill('Original');
  await page.locator('#saveContact').click();
  await page.getByRole('button', { name: 'Повторить исходное сохранение' }).click();
  await expect(page.locator('#contactPhotoStatus')).toContainText('Исходная операция подтверждена');
  await page.locator('#name').fill('Later edit');
  await page.locator('#saveContact').click();
  await expect(page.locator('#contactPhotoStatus')).toContainText('Правки остались');
  expect(requests).toEqual(['/api/v1/contacts/' + contact.id]);
  await expect(page.getByRole('button', { name: 'Повторить исходное сохранение' })).toBeVisible({ timeout: 3500 });
  await page.reload();
  await page.locator('#addBtn').click();
  await expect(page.getByRole('button', { name: 'Повторить исходное сохранение' })).toBeVisible();
});
