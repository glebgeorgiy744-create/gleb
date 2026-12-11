import { expect, open, test } from '../helpers/server.ts';

type Tx = {
  get: (store: string, key: string) => Promise<any>;
  all: (store: string) => Promise<any[]>;
  put: (store: string, key: string, value: unknown) => Promise<unknown>;
  abort: () => void;
};

for (const [version, kind] of [[2, 'PUT'], [2, 'POST'], [3, 'PUT'], [3, 'PATCH']] as const) {
  test('F-13 reopening quarantines a reappearing activated source: ' + version + '/' + kind, async ({ page }) => {
    await open(page);
    const result = await page.evaluate(async ({ version, kind }) => {
      const repository = '/js/recovery-store.js';
      const coordinator = '/js/mutation-coordinator.js';
      const policies = '/js/preferences-sync.js';
      const { importRecovery, openRecoveryStore, exportUnresolvedRecovery } = await import(repository);
      const { createMutationCoordinator } = await import(coordinator);
      const { createPreferenceSync } = await import(policies);
      const store = await openRecoveryStore(indexedDB, 'synthetic-reopened-marker');
      const id = kind === 'PUT' ? 'legacy:theme' : 'legacy';
      const key = kind === 'PUT' ? 'gleb006-preferences-pending:legacy' : 'gleb006-operation:legacy';
      const unavailable = 'gleb006-operation:unavailable';
      const original = 'synthetic original';
      const changed = 'synthetic reappearing source';
      const receipt = { about: 'historical' };
      const entry = kind === 'PUT'
        ? { id, scope: 'preference', field: 'theme', group: 'legacy', value: 'dark', expected: 'light', state: 'queued', order: 2 }
        : { id, operationId: id, scope: kind === 'POST' ? 'send:one' : 'edit:one', method: kind, state: 'uncertain', order: 2 };
      localStorage.setItem(key, changed);
      await store.transaction(['mutations', 'metadata'], 'readwrite', async (tx: Tx) => {
        await tx.put('mutations', id, entry);
        await tx.put('mutations', 'legacy:about', { id: 'legacy:about', scope: 'preference', field: 'about',
          group: 'legacy', state: 'confirmed', receipt, order: 1 });
        await tx.put('metadata', 'legacy-import-v1', { version, lostQuiescence: version === 2,
          imported: [{ key, raw: original, phase: 'activated' }, { key: unavailable, phase: 'quarantined' }],
          unresolved: [unavailable] });
      });
      const lock = (key: string, action: () => Promise<unknown>) => navigator.locks.request(key, action);
      await importRecovery(store, localStorage, lock);
      const unresolved = await importRecovery(store, localStorage, lock);
      const requests: string[] = [];
      const backend = await createMutationCoordinator(store, {
        execute() { requests.push(kind); return { message: {} }; },
        preferences() { return { preferences: { theme: 'light' } }; },
        putPreferences(_expected: unknown, values: object) { requests.push('PUT'); return { preferences: values }; },
      }, { notify: null });
      await createPreferenceSync(backend, () => {}).refresh();
      if (kind === 'PUT') await backend.processPreference(id, 'replace', { theme: 'light' });
      else try { await backend.retry({ id }); } catch { /* Quarantined. */ }
      const rows = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
      const material = await exportUnresolvedRecovery(store, localStorage, [key]);
      store.close();
      return { requests, unresolved, rows, key, material };
    }, { version, kind });
    expect(result.requests).toEqual([]);
    expect(result.unresolved).toContain(result.key);
    expect(result.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ state: 'quarantined', migrationKey: result.key }),
      expect.objectContaining({ id: 'legacy:about', state: 'confirmed', receipt: { about: 'historical' } }),
    ]));
    expect(result.material).toEqual([{ key: result.key, raw: 'synthetic reappearing source',
      stagedOriginal: 'synthetic original', reappearedSource: 'synthetic reappearing source' }]);
  });
}

for (const preferenceFirst of [true, false]) {
  test('F-13 multi-source batch has one abortable activation barrier: ' + preferenceFirst, async ({ page }) => {
    await open(page);
    const result = await page.evaluate(async preferenceFirst => {
      const repository = '/js/recovery-store.js';
      const coordinator = '/js/mutation-coordinator.js';
      const policies = '/js/preferences-sync.js';
      const { openRecoveryStore, importRecovery } = await import(repository);
      const { createMutationCoordinator } = await import(coordinator);
      const { createPreferenceSync } = await import(policies);
      const name = 'synthetic-batch-barrier';
      let store = await openRecoveryStore(indexedDB, name);
      const id = 'batch';
      const send = 'gleb006-operation:' + id;
      const pref = 'gleb006-preferences-pending:theme';
      localStorage.setItem(send, JSON.stringify({ operationId: id, scope: 'send:one', method: 'POST',
        path: '/api/v1/contacts/one/messages', encoded: '{"text":"synthetic"}',
        body: '{"text":"synthetic","operationId":"batch"}' }));
      localStorage.setItem(pref, JSON.stringify({ id: 'theme', phase: 'queued',
        expected: { theme: 'light' }, values: { theme: 'dark' }, created: preferenceFirst ? -1 : 1 }));
      const lock = (key: string, action: () => Promise<unknown>) => navigator.locks.request(key, action);
      const calls: string[] = [];
      const transport = {
        execute() { calls.push('POST'); return { message: { id: 'm' } }; },
        preferences() { return { preferences: { theme: 'light' } }; },
        putPreferences(_expected: unknown, preferences: object) { calls.push('PUT'); return { preferences }; },
      };
      let attempted = 0;
      async function probe() {
        const backend = await createMutationCoordinator(store, transport, { notify: null });
        await createPreferenceSync(backend, () => {}).refresh();
        try { await backend.retry({ id }); } catch { /* The batch has not committed. */ }
      }
      const abortActivation = { transaction(names: string[], mode: string, action: (tx: Tx) => Promise<unknown>) {
        return store.transaction(names, mode, async (tx: Tx) => {
          let targets = 0;
          const value = await action({ ...tx, put: async (name: string, id: string, entry: any) => {
            if (name === 'mutations' && !entry.migrationKey && ['uncertain', 'queued'].includes(entry.state)) targets++;
            return tx.put(name, id, entry);
          } });
          if (targets) { attempted = targets; tx.abort(); }
          return value;
        });
      } };
      let aborted = false;
      let between = 0;
      try {
        await importRecovery(abortActivation, localStorage, lock, async () => {
          if ([send, pref].filter(key => localStorage.getItem(key) === null).length === 1) {
            between++;
            await probe();
          }
          return true;
        });
      } catch { aborted = true; }
      store.close();
      store = await openRecoveryStore(indexedDB, name);
      await probe();
      const before = [...calls];
      const states = await store.transaction(['mutations'], 'readonly', async (tx: Tx) =>
        (await tx.all('mutations')).map(entry => entry.state));
      const unresolved = await importRecovery(store, localStorage, lock);
      await probe();
      store.close();
      return { attempted, aborted, between, before, states, unresolved, calls };
    }, preferenceFirst);
    expect(result).toMatchObject({ attempted: 2, aborted: true, before: [], states: ['migration_pending', 'migration_pending'],
      unresolved: [], calls: ['PUT', 'POST'] });
    expect(result.between).toBeGreaterThan(0);
  });
}

for (const scenario of ['changed-source', 'lost-quiescence']) {
  test('F-13 unverified migration cannot dispatch during verification or after ' + scenario, async ({ page }) => {
    await open(page);
    const result = await page.evaluate(async scenario => {
      const repository = '/js/recovery-store.js';
      const mutations = '/js/mutation-coordinator.js';
      const policies = '/js/preferences-sync.js';
      const { openRecoveryStore, importRecovery } = await import(repository);
      const { createMutationCoordinator } = await import(mutations);
      const { createPreferenceSync } = await import(policies);
      const store = await openRecoveryStore(indexedDB, 'synthetic-import-dispatch-gate');
      const id = 'original';
      const key = 'gleb006-operation:' + id;
      const prefKey = 'gleb006-preferences-pending:theme';
      const original = JSON.stringify({ operationId: id, scope: 'send:one', method: 'POST',
        path: '/api/v1/contacts/one/messages', encoded: '{"text":"original"}',
        body: '{"text":"original","operationId":"original"}' });
      localStorage.setItem(key, original);
      localStorage.setItem(prefKey, JSON.stringify({ id: 'theme', phase: 'queued',
        expected: { theme: 'light' }, values: { theme: 'dark' } }));
      const locked = (name: string, action: () => Promise<unknown>) => navigator.locks.request(name, action);
      const dispatches: string[] = [];
      const transport = {
        async execute() { dispatches.push('POST'); return { message: { id: 'm', sequence: 1, role: 'user', text: 'original' } }; },
        async preferences() { return { preferences: { theme: 'light' } }; },
        async putPreferences(_expected: unknown, values: object) { dispatches.push('PUT'); return { preferences: values }; },
      };
      async function probe() {
        const backend = await createMutationCoordinator(store, transport, { notify: null });
        await createPreferenceSync(backend, () => {}).refresh();
        const visible = backend.recoverable('send:one').length;
        try { await backend.retry({ id }); } catch { /* Must remain terminal for dispatch. */ }
        return visible;
      }
      let during = -1;
      let checks = 0;
      const unresolved = await importRecovery(store, localStorage, locked, async () => {
        if (++checks !== 2) return true;
        localStorage.setItem(key, original.replaceAll('text\\":\\"original', 'text\\":\\"changed') + ' ');
        if (scenario === 'lost-quiescence') {
          localStorage.setItem(prefKey, JSON.stringify({ id: 'theme', phase: 'queued',
            expected: { theme: 'light' }, values: { theme: 'light' } }));
        }
        during = await probe();
        return scenario !== 'lost-quiescence';
      });
      const after = await probe();
      const records = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
      const marker = await store.transaction(['metadata'], 'readonly', (tx: Tx) => tx.get('metadata', 'legacy-import-v1'));
      store.close();
      return { dispatches, during, after, unresolved, records, marker, retained: localStorage.getItem(key) !== null };
    }, scenario);
    expect(result.during).toBe(0);
    expect(result.after).toBe(0);
    expect(result.unresolved).toContain('gleb006-operation:original');
    expect(result.retained).toBe(true);
    expect(result.records.find((entry: { id: string }) => entry.id === 'original').state).toBe('quarantined');
    expect(result.marker).toBeTruthy();
    expect(result.dispatches).toEqual(scenario === 'changed-source' ? ['PUT'] : []);
  });
}

test('F-13 an old unresolved marker cannot release already-published recovery records', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const mutations = '/js/mutation-coordinator.js';
    const { openRecoveryStore, importRecovery } = await import(repository);
    const { createMutationCoordinator } = await import(mutations);
    const store = await openRecoveryStore(indexedDB, 'synthetic-legacy-marker');
    const id = 'different';
    const send = 'gleb006-operation:' + id;
    const pref = 'gleb006-preferences-pending:theme';
    localStorage.setItem(send, '{');
    localStorage.setItem(pref, JSON.stringify({ id: 'theme', phase: 'queued',
      expected: { theme: 'dark' }, values: { theme: 'light' } }));
    await store.transaction(['mutations', 'metadata'], 'readwrite', async (tx: Tx) => {
      await tx.put('metadata', 'legacy-import-v1', { imported: [], unresolved: [send, pref] });
      await tx.put('mutations', id, { id, operationId: id, scope: 'send:one', state: 'uncertain', body: 'original' });
      await tx.put('mutations', 'theme:theme', { id: 'theme:theme', scope: 'preference', field: 'theme',
        group: 'theme', value: 'dark', state: 'queued' });
    });
    const unresolved = await importRecovery(store, localStorage,
      (key: string, action: () => Promise<unknown>) => navigator.locks.request(key, action));
    let dispatched = 0;
    const coordinator = await createMutationCoordinator(store, {
      execute() { dispatched++; return {}; }, putPreferences() { dispatched++; return { preferences: { theme: 'dark' } }; },
    }, { notify: null });
    try { await coordinator.retry({ id }); } catch { /* Must be quarantined. */ }
    await coordinator.processPreference('theme:theme');
    const states = await store.transaction(['mutations'], 'readonly', async (tx: Tx) =>
      (await tx.all('mutations')).map(entry => entry.state));
    store.close();
    return { unresolved, dispatched, states, original: localStorage.getItem(send) };
  });
  expect(result).toEqual({ unresolved: ['gleb006-operation:different', 'gleb006-preferences-pending:theme'],
    dispatched: 0, states: ['quarantined', 'quarantined'], original: '{' });
});

test('F-13 mismatched migration ownership cannot erase an unrelated draft', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const mutations = '/js/mutation-coordinator.js';
    const { openRecoveryStore, importRecovery } = await import(repository);
    const { createMutationCoordinator } = await import(mutations);
    const store = await openRecoveryStore(indexedDB, 'synthetic-context-mismatch');
    const mutation = 'gleb006-operation:operation';
    localStorage.setItem(mutation, JSON.stringify({
      operationId: 'operation', scope: 'send:one', method: 'POST', path: '/api/v1/contacts/one/messages',
      encoded: '{"text":"sent"}', body: '{"text":"sent","operationId":"operation"}',
      context: { owner: 'B', contact: 'other', stamp: 'B1' },
    }));
    localStorage.setItem('gleb006-draft-v2:other:B', JSON.stringify({ stamp: 'B1', text: 'unrelated', base: '' }));
    const quarantined = await importRecovery(store, localStorage,
      (key: string, action: () => Promise<unknown>) => navigator.locks.request(key, action));
    const coordinator = await createMutationCoordinator(store, {
      execute: async () => ({ message: { id: 'm', sequence: 1, role: 'user', text: 'sent' } }),
    }, { notify: null });
    const pending = coordinator.pending('send:one');
    if (pending) await coordinator.retry(pending);
    const draft = await store.transaction(['drafts'], 'readonly', (tx: Tx) => tx.get('drafts', 'B:other'));
    store.close();
    return { quarantined, preserved: localStorage.getItem(mutation) !== null, text: draft?.text };
  });
  expect(result).toEqual({ quarantined: ['gleb006-operation:operation'], preserved: true, text: 'unrelated' });
});

test('F-13 retirement interruption keeps a committed witness and an undispatchable destination', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const mutations = '/js/mutation-coordinator.js';
    const { openRecoveryStore, importRecovery } = await import(repository);
    const { createMutationCoordinator } = await import(mutations);
    const name = 'synthetic-retirement-interruption';
    let store = await openRecoveryStore(indexedDB, name);
    const id = 'retired';
    const key = 'gleb006-operation:' + id;
    const body = '{"text":"synthetic","operationId":"retired"}';
    localStorage.setItem(key, JSON.stringify({ operationId: id, scope: 'send:one', method: 'POST',
      path: '/api/v1/contacts/one/messages', encoded: '{"text":"synthetic"}', body }));
    const lock = (key: string, action: () => Promise<unknown>) => navigator.locks.request(key, action);
    const local = {
      get length() { return localStorage.length; },
      key: (index: number) => localStorage.key(index),
      getItem: (key: string) => localStorage.getItem(key),
      removeItem(key: string) {
        localStorage.removeItem(key);
        throw Error('Synthetic interruption after localStorage retirement');
      },
    };
    let interrupted = false;
    try { await importRecovery(store, local, lock); } catch { interrupted = true; }
    store.close();
    store = await openRecoveryStore(indexedDB, name);
    const witness = await store.transaction(['metadata'], 'readonly', (tx: Tx) => tx.get('metadata', 'legacy-import-v1'));
    const sent: string[] = [];
    const backend = await createMutationCoordinator(store, {
      execute(entry: { body: string }) { sent.push(entry.body); return { message: { id: 'm' } }; },
    }, { notify: null });
    try { await backend.retry({ id }); } catch { /* Still staged. */ }
    const before = sent.length;
    const unresolved = await importRecovery(store, localStorage, lock);
    await backend.reload();
    const available = backend.recoverable('send:one');
    await backend.retry({ id });
    await importRecovery(store, localStorage, lock);
    const records = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
    store.close();
    return { interrupted, phase: witness.imported[0].phase, before, unresolved, sent,
      retired: localStorage.getItem(key) === null, count: records.length, available: available.length };
  });
  expect(result).toEqual({ interrupted: true, phase: 'verified', before: 0, unresolved: [],
    sent: ['{"text":"synthetic","operationId":"retired"}'], retired: true, count: 1, available: 1 });
});

test('F-13 collisions and modified destination semantics retain original recovery keys', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const { openRecoveryStore, importRecovery } = await import(repository);
    const store = await openRecoveryStore(indexedDB, 'synthetic-import-revalidation');
    const mutation = 'gleb006-operation:keep';
    const preference = 'gleb006-preferences-pending:group';
    localStorage.setItem(mutation, JSON.stringify({
      operationId: 'keep', scope: 'send:one', method: 'POST', path: '/api/v1/contacts/one/messages',
      encoded: '{"text":"sent"}', body: '{"text":"sent","operationId":"keep"}',
    }));
    localStorage.setItem(preference, JSON.stringify({ id: 'group', phase: 'queued',
      expected: { theme: 'light', about: '' }, values: { theme: 'dark', about: 'synthetic' } }));
    await store.transaction(['mutations'], 'readwrite', (tx: Tx) =>
      tx.put('mutations', 'group:theme', { id: 'group:theme', value: 'original' }));
    const locked = (key: string, action: () => Promise<unknown>) => navigator.locks.request(key, action);
    let checks = 0;
    const unresolved = await importRecovery(store, localStorage, locked, async () => {
      if (++checks === 2) await store.transaction(['mutations'], 'readwrite', async (tx: Tx) => {
        const entry = await tx.get('mutations', 'keep');
        await tx.put('mutations', 'keep', { ...entry, path: '/api/v1/contacts/other/messages' });
      });
      return true;
    });
    const records = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
    store.close();
    return { unresolved, records, sources: [mutation, preference].every(key => localStorage.getItem(key) !== null) };
  });
  expect(result.unresolved).toEqual(['gleb006-preferences-pending:group', 'gleb006-operation:keep']);
  expect(result.sources).toBe(true);
  expect(result.records).toEqual(expect.arrayContaining([
    { id: 'group:theme', value: 'original' }, expect.objectContaining({ id: 'keep', state: 'quarantined' }),
  ]));
  expect(result.records).toHaveLength(2);
});

test('real IndexedDB receipt abort and cross-owner replay preserve exact identity and draft ownership', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const coordinatorPath = '/js/mutation-coordinator.js';
    const { openRecoveryStore, draftKey } = await import(repository);
    const { createMutationCoordinator } = await import(coordinatorPath);
    const store = await openRecoveryStore(indexedDB, 'synthetic-receipt-abort');
    let breakReceipt = false;
    const requests: string[] = [];
    const ledger = new Map<string, { message: { id: string; sequence: number; text: string; role: string } }>();
    const transport = {
      async execute(entry: { body: string; operationId: string }) {
        requests.push(entry.body);
        const previous = ledger.get(entry.operationId);
        if (previous) return previous;
        const next = { message: { id: 'm', sequence: 1, text: JSON.parse(entry.body).text, role: 'user' } };
        ledger.set(entry.operationId, next);
        breakReceipt = true;
        return next;
      },
    };
    const failingStore = { transaction(names: string[], mode: string, action: (tx: Tx) => Promise<unknown>) {
      if (mode === 'readwrite' && names.includes('drafts') && breakReceipt) {
        breakReceipt = false;
        return store.transaction(names, mode, async (tx: Tx) => { await action(tx); tx.abort(); });
      }
      return store.transaction(names, mode, action);
    } };
    const read = (table: string, key: string) => store.transaction([table], 'readonly', (tx: Tx) => tx.get(table, key));
    const a = draftKey('owner-a', 'one');
    const b = draftKey('owner-b', 'one');
    const text = 'same' + String.fromCharCode(0, 0xd800);
    await store.transaction(['drafts'], 'readwrite', async (tx: Tx) => {
      await tx.put('drafts', a, { owner: 'owner-a', contact: 'one', stamp: 'a1', text, base: '' });
      await tx.put('drafts', b, { owner: 'owner-b', contact: 'one', stamp: 'b1', text, base: '' });
    });
    const first = await createMutationCoordinator(failingStore, transport, { notify: null });
    let aborted = false;
    try { await first.send('one', text, { owner: 'owner-a', contact: 'one', stamp: 'a1' }); }
    catch { aborted = true; }
    const second = await createMutationCoordinator(store, transport, { notify: null });
    const captured = second.pending('send:one');
    const unconsumed = await read('drafts', a);
    await second.retry(captured);
    await first.retry(captured);
    let missing = '';
    try { await second.retry({ id: 'missing' }); } catch (error) { missing = (error as { code: string }).code; }
    let stale = '';
    try { await first.send('one', text, { owner: 'owner-a', contact: 'one', stamp: 'a1' }); }
    catch (error) { stale = (error as { code: string }).code; }
    const [consumed, competing, terminal] = await Promise.all([read('drafts', a), read('drafts', b), read('mutations', captured.id)]);
    store.close();
    return { aborted, unconsumed, consumed, competing, terminal, missing, stale, requests, ledger: ledger.size, text };
  });
  expect(result.aborted).toBe(true);
  expect(result.unconsumed.consumed).toBeUndefined();
  expect(result.consumed.consumed).toBe(true);
  expect(result.competing.text).toBe(result.text);
  expect(result.terminal.cleanup).toBe('ownership-unproven');
  expect(result.terminal.state).toBe('confirmed');
  expect(result.missing).toBe('recovery_missing');
  expect(result.stale).toBe('draft_already_submitted');
  expect(result.requests).toHaveLength(2);
  expect(result.requests[0]).toBe(result.requests[1]);
  expect(result.ledger).toBe(1);
});

test('real IndexedDB interrupted migration retries without duplicating valid or losing malformed records', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const modulePath = '/js/recovery-store.js';
    const { openRecoveryStore, importRecovery } = await import(modulePath);
    const store = await openRecoveryStore(indexedDB, 'synthetic-migration-abort');
    const id = 'synthetic-id';
    const key = 'gleb006-operation:' + id;
    const malformed = 'gleb006-operation:malformed';
    const encoded = JSON.stringify({ text: 'exact' + String.fromCharCode(0, 0xd800) });
    const body = JSON.stringify({ ...JSON.parse(encoded), operationId: id });
    localStorage.setItem(key, JSON.stringify({ operationId: id, method: 'POST', path: '/api/v1/contacts/one/messages',
      scope: 'send:one', encoded, body }));
    localStorage.setItem(malformed, '{');
    const locked = (name: string, action: () => Promise<unknown>) => navigator.locks.request(name, action);
    const failingStore = { transaction(names: string[], mode: string, action: (tx: Tx) => Promise<unknown>) {
      return store.transaction(names, mode, async (tx: Tx) => { await action(tx); tx.abort(); });
    } };
    let aborted = false;
    try { await importRecovery(failingStore, localStorage, locked); } catch { aborted = true; }
    const survived = localStorage.getItem(key) !== null;
    const initial = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
    const unresolved = await importRecovery(store, localStorage, locked);
    await importRecovery(store, localStorage, locked);
    const migrated = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
    store.close();
    return { aborted, survived, initial, unresolved, migrated, body, retired: localStorage.getItem(key) === null,
      preserved: localStorage.getItem(malformed) === '{' };
  });
  expect(result).toMatchObject({ aborted: true, survived: true, initial: [], retired: true, preserved: true,
    unresolved: ['gleb006-operation:malformed'] });
  expect(result.migrated).toHaveLength(1);
  expect(result.migrated[0]).toMatchObject({ id: 'synthetic-id', body: result.body, state: 'uncertain' });
});

test('real IndexedDB preference decisions target captured IDs and permit independent fields', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const mutations = '/js/mutation-coordinator.js';
    const policies = '/js/preferences-sync.js';
    const store = await (await import(repository)).openRecoveryStore(indexedDB, 'synthetic-preferences');
    const { createMutationCoordinator } = await import(mutations);
    const { createPreferenceSync } = await import(policies);
    let preferences: Record<string, string> = { about: 'external', theme: 'light' };
    const coordinator = await createMutationCoordinator(store, {
      preferences: async () => ({ preferences }),
      async putPreferences(expected: Record<string, string>, values: Record<string, string>) {
        for (const [field, value] of Object.entries(expected)) if ((preferences[field] ?? '') !== value) {
          throw Object.assign(Error('conflict'), { code: 'preferences_conflict' });
        }
        preferences = { ...preferences, ...values };
        return { preferences };
      },
    }, { notify: null });
    const sync = createPreferenceSync(coordinator, () => {});
    const full = await sync.submit({ about: 'first', theme: 'dark' }, { about: 'stale', theme: 'light' });
    const partial = sync.status();
    const captured = sync.capture();
    const [later] = await coordinator.enqueuePreferences({ about: 'later' }, preferences);
    await sync.resolve(captured, false);
    const records = await store.transaction(['mutations'], 'readonly', (tx: Tx) => tx.all('mutations'));
    store.close();
    return { full, partial, preferences, captured, later, states: Object.fromEntries(records.map((entry: any) => [entry.id, entry.state])) };
  });
  expect(result).toMatchObject({ full: false, partial: 'partial', preferences: { about: 'external', theme: 'dark' } });
  expect(result.captured).toHaveLength(1);
  expect(result.states[result.captured[0]]).toBe('discarded');
  expect(result.states[result.later.id]).toBe('queued');
});

test('real IndexedDB blocked upgrades and aborted enqueue do not dispatch', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const repository = '/js/recovery-store.js';
    const mutations = '/js/mutation-coordinator.js';
    const { openRecoveryStore } = await import(repository);
    const { createMutationCoordinator } = await import(mutations);
    const name = 'synthetic-blocked-upgrade';
    const previousOpen = indexedDB.open(name, 1);
    const old = await new Promise<IDBDatabase>((resolve, reject) => {
      previousOpen.onsuccess = () => resolve(previousOpen.result);
      previousOpen.onerror = () => reject(previousOpen.error);
    });
    let blocked = false;
    try { await openRecoveryStore({ open: () => indexedDB.open(name, 2) }, name); }
    catch { blocked = true; }
    old.close();
    const store = await openRecoveryStore(indexedDB, 'synthetic-aborted-intent');
    let dispatches = 0;
    const failingStore = { transaction(names: string[], mode: string, action: (tx: Tx) => Promise<unknown>) {
      return mode === 'readwrite'
        ? store.transaction(names, mode, async (tx: Tx) => { await action(tx); tx.abort(); })
        : store.transaction(names, mode, action);
    } };
    const coordinator = await createMutationCoordinator(failingStore, {
      execute() { dispatches++; },
    }, { notify: null });
    let rejected = false;
    try { await coordinator.send('one', 'synthetic'); } catch { rejected = true; }
    const durableCount = await store.transaction(['mutations'], 'readonly', async (tx: Tx) => (await tx.all('mutations')).length);
    store.close();
    return { blocked, rejected, dispatches, durableCount };
  });
  expect(result).toEqual({ blocked: true, rejected: true, dispatches: 0, durableCount: 0 });
});

test('synthetic compatibility interruption after local commit recovers draft acknowledgment without duplicating', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const outboxModule = '/js/local-outbox.js';
    const storageModule = '/js/storage.js';
    const stateModule = '/js/state.js';
    const draftModule = '/js/drafts.js';
    const { createLocalOutbox } = await import(outboxModule);
    const { createStorage } = await import(storageModule);
    const { createState } = await import(stateModule);
    const { createDrafts } = await import(draftModule);
    const storage = createStorage(() => localStorage, 'synthetic-compat-state');
    storage.write({ profile: {}, contacts: [{ id: 'one', name: 'Synthetic', messages: [] }] });
    const model = createState(storage);
    const drafts = createDrafts(() => localStorage, 'synthetic-owner');
    drafts.set('one', 'pending');
    const lock = (action: () => unknown) => navigator.locks.request('synthetic-compat-lock', action);
    const broken = createLocalOutbox(model, lock, { ...drafts, clearCompatibilityOwner() { throw Error('interrupted'); } });
    let interrupted = false;
    try { await broken.send('one', 'pending', 0, drafts.stamp('one'), 'pending'); } catch { interrupted = true; }
    const before = model.data.contacts[0].messages.length;
    const resumed = createLocalOutbox(createState(storage), lock, drafts);
    await resumed.recover();
    await resumed.recover();
    return { interrupted, before, after: storage.load().data.contacts[0].messages.length, draft: drafts.value('one') };
  });
  expect(result).toEqual({ interrupted: true, before: 1, after: 1, draft: '' });
});
