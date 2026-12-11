import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { createTransport, storageMode } from '../../public/js/backend.js';
import { createMutationCoordinator } from '../../public/js/mutation-coordinator.js';
import { createPersistentDrafts } from '../../public/js/persistent-drafts.js';
import { createDrafts } from '../../public/js/drafts.js';
import { createPreferenceSync } from '../../public/js/preferences-sync.js';
import { createState } from '../../public/js/state.js';
import { mergeConfirmedMessages } from '../../public/js/messages.js';
import { createConversationHistory } from '../../public/js/conversation-history.js';
import { exportUnresolvedRecovery, importRecovery } from '../../public/js/recovery-store.js';

const deferred = () => Promise.withResolvers();

test('UI-004 a queued edit inherits an acknowledged draft base at durable write time', async () => {
  const journal = memoryRecovery();
  const entered = deferred();
  const acknowledge = deferred();
  const write = deferred();
  let hold = false;
  const store = { transaction(names, mode, action) {
    if (hold && names.length === 1 && names[0] === 'drafts' && mode === 'readwrite') {
      hold = false;
      return write.promise.then(() => journal.transaction(names, mode, action));
    }
    return journal.transaction(names, mode, action);
  } };
  let server = '';
  const backend = await coordinate(store, { async execute(entry) {
    const { text, expected } = JSON.parse(entry.encoded);
    if (expected !== createHash('sha256').update(server, 'utf16le').digest('hex')) {
      throw Object.assign(Error('Draft conflict'), { code: 'draft_conflict' });
    }
    if (text === 'first') { entered.resolve(); await acknowledge.promise; }
    server = text;
    return { text };
  } });
  const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
  drafts.load('one', '');
  await drafts.set('one', 'first');
  const first = drafts.flush('one');
  await entered.promise;
  hold = true;
  const second = drafts.set('one', 'second');
  acknowledge.resolve();
  await first;
  write.resolve();
  assert.equal(await second, true);
  await drafts.flush('one');
  assert.equal(server, 'second');
});

for (const version of [2, 3]) for (const newerActive of [false, true]) {
  test('F-13 logical draft quarantine v' + version + ' newer active=' + newerActive, async () => {
    const store = memoryRecovery();
    const key = 'gleb006-draft-v2:one:owner';
    const draft = { owner: 'owner', contact: 'one', stamp: 'old', text: 'experimental', base: '' };
    const raw = JSON.stringify(draft);
    await store.transaction(['drafts', 'metadata', 'mutations'], 'readwrite', async tx => {
      await tx.put('drafts', 'owner:one', newerActive ? { ...draft, stamp: 'newer', text: 'already independent' } : draft);
      await tx.put('metadata', 'legacy-import-v1', { version,
        imported: [{ key, raw, phase: 'activated' }], unresolved: [] });
      await tx.put('mutations', 'old-send', { id: 'old-send', state: 'uncertain', scope: 'send:one',
        context: { owner: 'owner', contact: 'one', stamp: 'old' } });
      await tx.put('mutations', 'historical', { id: 'historical', state: 'confirmed', receipt: sent('historical') });
      if (!newerActive) await tx.put('mutations', 'old-patch', { id: 'old-patch', state: 'uncertain',
        scope: 'draft:one:owner', context: { owner: 'owner', contact: 'one', stamp: 'old' } });
    });
    const conflicting = JSON.stringify({ ...draft, stamp: 'reappeared', text: 'changed source' });
    const local = { length: 1, key: () => key, getItem: id => id === key ? conflicting : null };
    await importRecovery(store, local, direct);
    const calls = [];
    const backend = await coordinate(store, { execute(entry) {
      calls.push(entry.scope);
      return { text: JSON.parse(entry.encoded ?? '{}').text };
    } });
    const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
    drafts.load('one', '');
    await assert.rejects(backend.retry({ id: 'old-send' }), { code: 'recovery_terminal' });
    assert.deepEqual(calls, []);
    if (newerActive) assert.equal(drafts.value('one'), 'already independent');
    else {
      await drafts.flush('one');
      assert.deepEqual(calls, []);
      assert.equal(await drafts.set('one', 'independent'), true);
    }
    await drafts.flush('one');
    await importRecovery(store, local, direct);
    await assert.rejects(backend.retry({ id: 'old-send' }), { code: 'recovery_terminal' });
    assert.equal(drafts.value('one'), newerActive ? 'already independent' : 'independent');
    assert.deepEqual(calls, ['draft:one:owner']);
    const saved = await store.transaction(['drafts', 'mutations', 'metadata'], 'readonly', async tx => ({
      quarantine: (await tx.all('drafts')).find(value => value.migrationKey === key),
      receipt: await tx.get('mutations', 'historical'),
      marker: await tx.get('metadata', 'legacy-import-v1'),
    }));
    assert.equal(saved.quarantine.stamp, 'old');
    if (!newerActive) assert.equal(saved.quarantine.text, 'experimental');
    assert.equal(saved.marker.imported[0].raw, raw);
    assert.equal(saved.marker.imported[0].reappearedSource, conflicting);
    assert.deepEqual(saved.receipt.receipt, sent('historical'));
  });
}

test('F-13 a witnessless v2 marker contains existing input without assigning its stamp to the source', async () => {
  const store = memoryRecovery();
  const key = 'gleb006-draft-v2:one:owner';
  const current = { owner: 'owner', contact: 'one', stamp: 'independent', text: 'new input', base: '' };
  await store.transaction(['drafts', 'metadata', 'mutations'], 'readwrite', async tx => {
    await tx.put('drafts', 'owner:one', current);
    await tx.put('metadata', 'legacy-import-v1', { version: 2, imported: [{ key, phase: 'activated' }], unresolved: [] });
    await tx.put('mutations', 'old-send', { id: 'old-send', scope: 'send:one', state: 'uncertain',
      context: { owner: 'owner', contact: 'one', stamp: 'another-old-version' } });
  });
  const raw = '{"stamp":"reappeared","text":"conflicting source"}';
  const local = { length: 1, key: () => key, getItem: () => raw };
  assert.deepEqual(await importRecovery(store, local, direct), [key]);
  const calls = [];
  const backend = await coordinate(store, { execute(entry) {
    calls.push(entry.scope);
    return { text: JSON.parse(entry.encoded ?? '{}').text };
  } });
  const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
  drafts.load('one', '');
  await drafts.flush('one');
  assert.deepEqual(calls, []);
  await assert.rejects(backend.retry({ id: 'old-send' }), { code: 'recovery_terminal' });
  assert.equal(await drafts.set('one', 'fresh input'), true);
  await importRecovery(store, local, direct);
  await drafts.flush('one');
  assert.deepEqual(calls, ['draft:one:owner']);
  const [plan, records] = await store.transaction(['metadata', 'drafts'], 'readonly', async tx =>
    [(await tx.get('metadata', 'legacy-import-v1')).imported[0], await tx.all('drafts')]);
  assert.equal(plan.draftStamp, undefined);
  assert.equal(plan.raw, undefined);
  assert.equal(plan.reappearedSource, raw);
  assert.deepEqual(records.find(entry => entry.migrationKey === key), { ...current, migrationKey: key });
  const [exported] = await exportUnresolvedRecovery(store, local, [key]);
  assert.equal(exported.raw, raw);
  assert.deepEqual(exported.containedDraft, { ...current, migrationKey: key });
});

test('F-13 quarantined preference provenance blocks a derived replacement but permits fresh input', async () => {
  const store = memoryRecovery();
  await store.transaction(['mutations', 'metadata'], 'readwrite', async tx => {
    const base = { scope: 'preference', field: 'theme', expected: 'light', value: 'dark', order: 1 };
    await tx.put('mutations', 'legacy:theme', { ...base, id: 'legacy:theme', group: 'legacy',
      state: 'discarded', replacedBy: 'derived' });
    await tx.put('mutations', 'derived', { ...base, id: 'derived', state: 'queued' });
    await tx.put('metadata', 'order', 1);
    await tx.put('metadata', 'legacy-import-v1', { version: 3, imported: [],
      unresolved: ['gleb006-preferences-pending:legacy'] });
  });
  const calls = [];
  const backend = await coordinate(store, {
    preferences: async () => ({ preferences: { theme: 'light' } }),
    putPreferences: async (_expected, preferences) => { calls.push(preferences); return { preferences }; },
  });
  const sync = createPreferenceSync(backend, () => {});
  await sync.refresh();
  await backend.processPreference('derived', 'replace', { theme: 'light' });
  assert.deepEqual(calls, []);
  assert.equal(await sync.submit({ theme: 'light' }, { theme: 'light' }), true);
  assert.deepEqual(calls, [{ theme: 'light' }]);
});

for (const restart of [false, true]) {
  test('F-12 a reversal cannot bypass an aborted older claim: ' + restart, async () => {
    const journal = memoryRecovery();
    let abort = true;
    const store = { transaction(names, mode, action) {
      return journal.transaction(names, mode, tx => action({ ...tx, put: (name, id, entry) => {
        if (abort && entry.state === 'dispatching') { abort = false; throw Error('claim aborted'); }
        return tx.put(name, id, entry);
      } }));
    } };
    let value = 'old';
    const calls = [];
    const transport = {
      preferences: async () => ({ preferences: { about: value } }),
      async putPreferences(expected, next) {
        calls.push(next.about);
        assert.ok(expected.about === value || next.about === value);
        value = next.about;
        return this.preferences();
      },
    };
    const lock = serialLock();
    const first = await coordinate(store, transport, lock);
    const sync = createPreferenceSync(first, () => {});
    await sync.submit({ about: 'new' }, { about: 'old' });
    const other = restart ? await coordinate(store, transport, lock) : first;
    const reversal = createPreferenceSync(other, () => {});
    const result = await reversal.submitResult({ about: 'old' }, { about: 'old' });
    assert.equal(result.fields[0].state, 'queued');
    assert.deepEqual(calls, []);
    await createPreferenceSync(await coordinate(store, transport, lock), () => {}).refresh();
    assert.deepEqual(calls, ['new', 'old']);
    assert.equal(value, 'old');
  });
}

test('F-12 a later confirmed intention fences earlier queued recovery', async () => {
  const store = memoryRecovery();
  await store.transaction(['mutations'], 'readwrite', async tx => {
    for (const [order, value, state] of [[1, 'new', 'queued'], [2, 'old', 'confirmed']]) {
      await tx.put('mutations', String(order), { id: String(order), scope: 'preference', field: 'about',
        expected: 'old', value, state, order });
    }
  });
  let requests = 0;
  const backend = await coordinate(store, {
    preferences: async () => ({ preferences: { about: 'old' } }),
    putPreferences: async (_expected, preferences) => { requests++; return { preferences }; },
  });
  await createPreferenceSync(backend, () => {}).refresh();
  assert.equal(requests, 0);
  assert.equal((await backend.preferenceOutcome('1')).state, 'superseded');
});

test('F-12 failed journal refresh is visible and rereading reveals the original recovery identity', async () => {
  const journal = memoryRecovery();
  let fault = false;
  const backend = await coordinate({ transaction(names, mode, action) {
    return fault && mode === 'readonly' && names.length === 2 ? Promise.reject(Error('offline journal'))
      : journal.transaction(names, mode, action);
  } }, { async execute() { throw Error('transport loss'); } });
  fault = true;
  await assert.rejects(backend.send('one', 'synthetic'), /transport loss/);
  assert.equal(backend.journalIsStale(), true);
  assert.deepEqual(backend.recoverable('send:one'), []);
  fault = false;
  await backend.reload();
  assert.equal(backend.journalIsStale(), false);
  assert.equal(backend.recoverable('send:one').length, 1);
});

for (const faults of ['none', 'cache', 'notification', 'both']) {
  test('durable mutation outcomes across post-commit faults: ' + faults, async () => {
    const journal = memoryRecovery();
    let active = false;
    const store = { transaction(names, mode, action) {
      if (active && mode === 'readonly' && names.length === 2 && ['cache', 'both'].includes(faults)) {
        return Promise.reject(Error('Synthetic cache read failure'));
      }
      return journal.transaction(names, mode, action);
    } };
    const sends = [];
    let lost = true;
    const backend = await createMutationCoordinator(store, {
      async execute(entry) {
        if (entry.scope === 'create') return { contact: { id: 'one' } };
        if (entry.scope.startsWith('draft:')) return { text: JSON.parse(entry.encoded).text };
        sends.push(entry.id);
        if (lost) { lost = false; throw Error('Synthetic response loss'); }
        return sent('text');
      },
      preferences: async () => ({ preferences: { theme: 'dark', about: 'current' } }),
      putPreferences: async (_expected, preferences) => ({ preferences }),
    }, { lock: direct, notify: { postMessage() {
      if (['notification', 'both'].includes(faults)) throw Error('Synthetic broadcast failure');
    } } });
    active = true;
    const record = id => journal.transaction(['mutations'], 'readonly', tx => tx.get('mutations', id));
    const creation = await backend.create('one', { name: 'Synthetic' }, 'editor');
    await backend.applied(undefined, creation);
    await backend.bindEditor('other-editor', creation.contact);
    await assert.rejects(backend.send('one', 'text'), /Synthetic response loss/);
    const [id] = sends;
    assert.equal((await record(id)).state, 'uncertain');
    const receipt = await backend.retry({ id });
    await backend.applied(undefined, receipt);
    await backend.keepServerDraft(id);
    assert.deepEqual(sends, [id, id]);
    assert.equal((await record(id)).applied, true);
    assert.equal((await record(id)).cleanup, 'preserved');
    const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
    drafts.load('one', '');
    assert.equal(await drafts.set('one', 'local draft'), true);
    if (['cache', 'both'].includes(faults)) {
      // The explicit pre-dispatch refresh still reports storage availability.
      active = false;
    }
    await drafts.flush('one');
    active = true;
    assert.equal(drafts.value('one'), 'local draft');
    const sync = createPreferenceSync(backend, () => {});
    assert.equal((await sync.submitResult({ theme: 'dark' }, {})).saved, true);
    const [discard, replace] = await backend.enqueuePreferences({ about: 'next', english: 'A1' }, {});
    assert.equal((await backend.processPreference(discard.id, 'discard')).state, 'discarded');
    assert.equal((await backend.processPreference(replace.id, 'replace', {})).state, 'confirmed');
    assert.equal((await record(replace.id)).state, 'discarded');
    const editor = await journal.transaction(['metadata'], 'readonly', tx => tx.get('metadata', 'editor:other-editor'));
    assert.deepEqual(editor.contact, { id: 'one' });
  });
}

for (const failedField of ['about', 'theme']) {
  test('preference processing failure retains each committed intention: ' + failedField, async () => {
    const journal = memoryRecovery();
    const applied = [];
    const store = { transaction(names, mode, action) {
      return journal.transaction(names, mode, tx => action({ ...tx, put: async (name, id, entry) => {
        if (name === 'mutations' && entry.field === failedField && entry.state === 'dispatching') {
          throw Error('Synthetic dispatch transaction abort');
        }
        return tx.put(name, id, entry);
      } }));
    } };
    const backend = await coordinate(store, {
      preferences: async () => { throw Error('Synthetic observation failure'); },
      putPreferences: async (_expected, preferences) => {
        applied.push(...Object.keys(preferences));
        return { preferences };
      },
    });
    const sync = createPreferenceSync(backend, () => assert.fail('Failed read must not publish'));
    const result = await sync.submitResult({ about: 'synthetic', theme: 'dark' }, {});
    assert.equal(result.status, 'partial');
    assert.equal(sync.status(), 'projection_unconfirmed');
    const failed = result.fields.find(entry => entry.field === failedField);
    assert.equal(failed.state, 'queued');
    assert.equal(backend.pending('preference').id, failed.id);
    assert.deepEqual(applied, [failedField === 'about' ? 'theme' : 'about']);
  });
}

for (const scope of ['send:one', 'preference']) {
  test('F-13 dispatch rechecks eligibility in the claim transaction: ' + scope, async () => {
    const journal = memoryRecovery();
    const entry = { id: 'target', scope, state: 'queued', field: 'theme', expected: 'light', value: 'dark' };
    await journal.transaction(['mutations'], 'readwrite', tx => tx.put('mutations', entry.id, entry));
    let injected = false;
    const store = { transaction(names, mode, action) {
      return journal.transaction(names, mode, async tx => {
        if (mode === 'readwrite' && !injected) {
          injected = true;
          await tx.put('mutations', entry.id, { ...entry, migrationKey: 'quarantine', state: 'quarantined' });
        }
        return action(tx);
      });
    } };
    const backend = await coordinate(store, {
      execute: () => assert.fail('Unexpected POST'),
      putPreferences: () => assert.fail('Unexpected PUT'),
    });
    if (scope === 'preference') assert.equal((await backend.processPreference(entry.id)).state, 'quarantined');
    else await assert.rejects(backend.retry(entry), { code: 'recovery_terminal' });
    assert.equal((await journal.transaction(['mutations'], 'readonly', tx => tx.get('mutations', entry.id))).state, 'quarantined');
  });
}

for (const observeFirst of [true, false]) {
  test('F-05 completion retains an unapplied receipt and uses the latest observed baseline: ' + observeFirst, async () => {
    let server = 'initial';
    let online = false;
    let lost = true;
    const ledger = new Map();
    const expected = text => createHash('sha256').update(text, 'utf16le').digest('hex');
    const store = memoryRecovery();
    const backend = await coordinate(store, {
      async execute(entry) {
        if (ledger.has(entry.id)) return ledger.get(entry.id);
        const input = JSON.parse(entry.encoded);
        assert.equal(input.expected, expected(server));
        server = input.text;
        const receipt = { text: server };
        ledger.set(entry.id, receipt);
        if (lost) { lost = false; throw Error('Synthetic loss'); }
        return receipt;
      },
      async page() {
        if (!online) throw Error('Synthetic read failure');
        return { draft: server };
      },
    });
    const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
    drafts.load('one', server);
    await drafts.set('one', 'first');
    await assert.rejects(drafts.flush('one'), /Synthetic loss/);
    server = 'other owner';
    if (observeFirst) drafts.load('one', server);
    await assert.rejects(drafts.flush('one'), { code: 'draft_unconfirmed' });
    assert.equal(backend.unapplied('draft:one:owner').length, 1);
    assert.equal(drafts.status('one'), 'projection_unconfirmed');
    online = true;
    await drafts.flush('one');
    assert.equal(backend.unapplied('draft:one:owner').length, 0);
    assert.equal(drafts.value('one'), server);
    await drafts.set('one', 'second');
    await drafts.flush('one');
    assert.equal(server, 'second');
    assert.equal(ledger.size, 2);
  });
}

test('F-05 a new same-text draft remains identifiable after synchronization', async () => {
  const store = memoryRecovery();
  const backend = await coordinate(store, draftTransport(input => ({ text: input.text })));
  const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
  drafts.load('one', '');
  await drafts.set('one', 'same');
  await backend.send('one', 'same', { owner: 'owner', contact: 'one', stamp: drafts.stamp('one') });
  await drafts.reload();
  await drafts.set('one', 'same');
  const next = drafts.stamp('one');
  await drafts.flush('one');
  assert.equal(drafts.value('one'), 'same');
  assert.equal(drafts.stamp('one'), next);
});

test('F-05 historical draft replay resolves failure without overwriting newer authoritative text', async () => {
  const store = memoryRecovery();
  let server = '';
  let lose = true;
  const ledger = new Map();
  const transport = {
    async execute(entry) {
      if (ledger.has(entry.id)) return ledger.get(entry.id);
      server = JSON.parse(entry.encoded).text;
      const result = { text: server };
      ledger.set(entry.id, result);
      if (lose) { lose = false; throw Error('Acknowledgment lost'); }
      return result;
    },
    page: async () => ({ draft: server }),
  };
  const backend = await coordinate(store, transport);
  const a = await createPersistentDrafts(store, backend, 'owner-a', direct);
  const b = await createPersistentDrafts(store, backend, 'owner-b', direct);
  a.load('one', '');
  await a.set('one', 'Alice');
  await assert.rejects(a.flush('one'));
  b.load('one', server);
  await b.set('one', 'Bob');
  await b.flush('one');
  a.load('one', server);
  await a.flush('one');
  assert.equal(a.value('one'), 'Bob');
  assert.equal(a.status('one'), 'confirmed');
});

for (const onlineAfterDiscard of [true, false]) {
  test('F-06 discard reconciles or marks unconfirmed after a lost response: ' + onlineAfterDiscard, async () => {
    let server = 'light';
    let online = false;
    let visible = 'light';
    const backend = await coordinate(memoryRecovery(), {
      preferences: async () => { if (!online) throw Error('Offline'); return { preferences: { theme: server } }; },
      putPreferences: async () => { server = 'dark'; throw Error('Response lost'); },
    });
    const sync = createPreferenceSync(backend, values => { visible = values.theme; });
    assert.equal(await sync.submit({ theme: 'dark' }, { theme: 'light' }), false);
    online = onlineAfterDiscard;
    await sync.resolve(sync.capture(), false);
    assert.equal(sync.capture().length, 0);
    assert.equal(visible, online ? 'dark' : 'light');
    assert.equal(sync.status(), online ? 'discarded' : 'projection_unconfirmed');
  });
}

test('F-07 rejects an exhausted page that omits earlier sequences', () => {
  const view = createConversationHistory();
  const messages = Array.from({ length: 50 }, (_, i) =>
    ({ id: 'm' + i, sequence: i + 51, role: 'user', text: '' }));
  assert.throws(() => view.page({ before: null, messages }));
  assert.equal(view.initialized, false);
});

test('F-07 matching send acknowledgment with bot role remains uncertain', async () => {
  const backend = await coordinate(memoryRecovery(), createTransport(async path => path.endsWith('/session')
    ? json({ token: 'test' }) : json({ message: { ...sent('same').message, role: 'bot' } })));
  await assert.rejects(backend.send('one', 'same'), { code: 'invalid_response' });
  assert.equal(backend.pending('send:one').state, 'uncertain');
});

test('F-05 enqueue cannot dispatch a draft version consumed by a send', async () => {
  const store = memoryRecovery();
  let patches = 0;
  const backend = await coordinate(store, draftTransport(input => { patches++; return { text: input.text }; }));
  const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
  drafts.load('one', '');
  await drafts.set('one', 'Alice');
  const stamp = drafts.stamp('one');
  await backend.send('one', 'Alice', { owner: 'owner', contact: 'one', stamp });
  await assert.rejects(backend.draft('one', { text: 'Alice', expected: 'synthetic' }, 'owner', stamp),
    { code: 'draft_ineligible' });
  assert.equal(patches, 0);
});

test('F-05 a queued draft rechecks eligibility after it acquires its dispatch lock', async () => {
  const store = memoryRecovery();
  const waiting = deferred();
  const resume = deferred();
  let hold = true;
  let patches = 0;
  const backend = await coordinate(store, draftTransport(input => { patches++; return { text: input.text }; }),
    async (_key, action) => {
      if (hold) { hold = false; waiting.resolve(); await resume.promise; }
      return action();
    });
  const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
  drafts.load('one', '');
  await drafts.set('one', 'Alice');
  const stamp = drafts.stamp('one');
  const dispatch = assert.rejects(backend.draft('one', { text: 'Alice', expected: 'synthetic' }, 'owner', stamp),
    { code: 'draft_ineligible' });
  await waiting.promise;
  await backend.send('one', 'Alice', { owner: 'owner', contact: 'one', stamp });
  resume.resolve();
  await dispatch;
  assert.equal(patches, 0);
});

test('F-05 authoritative draft replaces a synced local projection', async () => {
  const store = memoryRecovery();
  const backend = await coordinate(store, draftTransport(input => ({ text: input.text })));
  const drafts = await createPersistentDrafts(store, backend, 'owner', direct);
  drafts.load('one', '');
  await drafts.set('one', 'Alice');
  await drafts.flush('one');
  drafts.load('one', 'Bob');
  assert.equal(drafts.value('one'), 'Bob');
});

test('F-05 preserved server text requires explicit recovery in a fresh owner', async () => {
  const store = memoryRecovery();
  const backend = await coordinate(store, draftTransport(input => ({ text: input.text })));
  const original = await createPersistentDrafts(store, backend, 'owner', direct);
  await original.set('one', 'sent');
  await backend.send('one', 'sent', { owner: 'owner', contact: 'one', stamp: original.stamp('one') });
  const fresh = await createPersistentDrafts(store, backend, 'other', direct);
  fresh.load('one', 'sent');
  assert.equal(fresh.value('one'), '');
});

test('F-12 failed draft storage is retried before synchronization', async () => {
  const store = memoryRecovery();
  let abort = true;
  const failingStore = { transaction(names, mode, action) {
    if (abort && mode === 'readwrite' && names.length === 1 && names[0] === 'drafts') return Promise.reject(Error('quota'));
    return store.transaction(names, mode, action);
  } };
  const backend = await coordinate(failingStore, draftTransport(input => ({ text: input.text })));
  const drafts = await createPersistentDrafts(failingStore, backend, 'owner', direct);
  drafts.load('one', '');
  assert.equal(await drafts.set('one', 'local'), false);
  abort = false;
  await drafts.flush('one');
  const restarted = await createPersistentDrafts(store, backend, 'owner', direct);
  assert.equal(restarted.value('one'), 'local');
});

test('F-06 recovery cannot publish historical convergence over a newer observation', async () => {
  const store = memoryRecovery();
  let server = { theme: 'dark' };
  const transport = {
    preferences: async () => ({ preferences: server }),
    putPreferences: async (_expected, values) => ({ preferences: server = { ...server, ...values } }),
  };
  const a = await coordinate(store, transport);
  const b = await coordinate(store, transport);
  const [entry] = await a.enqueuePreferences({ theme: 'dark' }, { theme: 'light' });
  await store.transaction(['mutations'], 'readwrite', tx => tx.put('mutations', entry.id, { ...entry, state: 'uncertain' }));
  await b.processPreference(entry.id, undefined, { theme: 'dark' });
  await transport.putPreferences({}, { theme: 'light' });
  let visible;
  const sync = createPreferenceSync(a, values => { visible = values.theme; });
  await sync.resolve([entry.id], true);
  assert.equal(visible, 'light');
});

test('F-06 rejected dependency permits queued correction against the unchanged baseline', async () => {
  const store = memoryRecovery();
  const requests = [];
  const backend = await coordinate(store, {
    async putPreferences(expected, values) {
      requests.push(expected);
      if (values.about === 'invalid') throw Object.assign(Error('rejected'), { code: 'invalid_input' });
      return { preferences: values };
    },
  });
  const [a] = await backend.enqueuePreferences({ about: 'invalid' }, { about: 'old' });
  const [b] = await backend.enqueuePreferences({ about: 'valid' }, { about: 'old' }, { about: { id: 'b', dependency: a.id } });
  await backend.processPreference(a.id);
  assert.equal((await backend.processPreference(b.id)).state, 'confirmed');
  assert.deepEqual(requests, [{ about: 'old' }, { about: 'old' }]);
});
const json = (body, status = 200) => Response.json(body, { status });
const direct = (_key, action) => action();
function memoryRecovery() {
  const tables = Object.fromEntries(['mutations','drafts','metadata'].map(name => [name, new Map()]));
  let tail = Promise.resolve();
  return { transaction(_names, _mode, action) {
    const result = tail.then(() => action({
      get: async (name, key) => structuredClone(tables[name].get(key)),
      all: async name => structuredClone([...tables[name].values()]),
      put: async (name, key, value) => tables[name].set(key, structuredClone(value)),
      remove: async (name, key) => tables[name].delete(key),
    }));
    tail = result.catch(() => {});
    return result;
  } };
}
const coordinate = (store, transport, lock = direct) => createMutationCoordinator(store, transport, { lock, notify: null });
function serialLock() {
  const running = new Map();
  return (key, action) => {
    const job = (running.get(key) ?? Promise.resolve()).then(action);
    running.set(key, job.catch(() => {}));
    return job;
  };
}
const sent = text => ({ message: { id: 'm', sequence: 1, role: 'user', text } });
const draftTransport = patch => ({ execute: entry => {
  const input = JSON.parse(entry.encoded);
  return entry.scope.startsWith('send:') ? sent(input.text) : patch(input);
} });

test('second review F-01 compatibility draft owners keep both versions', () => {
  const store = memory();
  const a = createDrafts(() => store, 'a');
  const b = createDrafts(() => store, 'b');
  a.set('one', 'Alice');
  b.set('one', 'Bob');
  assert.equal(a.value('one'), 'Alice');
  assert.equal(b.value('one'), 'Bob');
  b.clearCompatibilityOwner('one', 'a', 'Alice', a.stamp('one'));
  a.set('one', 'Later Alice');
  assert.equal(a.value('one'), 'Later Alice');
  assert.equal(b.value('one'), 'Bob');
});

test('F-05 synchronized version remains consumable after reopening', async () => {
  const store = memoryRecovery();
  const coordinator = await coordinate(store, draftTransport(input => ({ text: input.text })));
  const drafts = await createPersistentDrafts(store, coordinator, 'a', direct);
  drafts.load('one', '');
  await drafts.set('one', 'already sent');
  const stamp = drafts.stamp('one');
  await drafts.flush('one');
  const restarted = await createPersistentDrafts(store, coordinator, 'a', direct);
  restarted.load('one', 'already sent');
  await coordinator.send('one', 'already sent', { owner: 'a', contact: 'one', stamp });
  await restarted.reload();
  assert.equal(restarted.value('one'), '');
});

test('F-05 send-first ordering consumes exact version and protects later edits', async () => {
  const store = memoryRecovery();
  const entered = deferred();
  const release = deferred();
  const writes = [];
  const coordinator = await coordinate(store, draftTransport(async input => {
    writes.push(input.text);
    if (writes.length === 1) { entered.resolve(); await release.promise; }
    return { text: input.text };
  }));
  const drafts = await createPersistentDrafts(store, coordinator, 'a', direct);
  drafts.load('one', '');
  await drafts.set('one', 'sent');
  const stamp = drafts.stamp('one');
  const syncing = drafts.flush('one');
  await entered.promise;
  const recovered = await coordinate(store, draftTransport(input => ({ text: input.text })));
  await recovered.send('one', 'sent', { owner: 'a', contact: 'one', stamp });
  await drafts.reload();
  assert.equal(drafts.value('one'), '');
  await assert.rejects(coordinator.send('one', 'sent', { owner: 'a', contact: 'one', stamp }),
    { code: 'draft_already_submitted' });
  await drafts.set('one', 'later edit');
  release.resolve();
  await syncing;
  assert.equal(drafts.value('one'), 'later edit');
  assert.deepEqual(writes, ['sent', 'later edit']);
});

test('F-07 rejects conflicting sequence assignments across confirmed reads', () => {
  const exact = { id: 'm', sequence: 1, role: 'user', text: '\0\ud800' };
  assert.deepEqual(mergeConfirmedMessages([exact], [{ ...exact }]), [exact]);
  assert.throws(() => mergeConfirmedMessages([exact], [{ ...exact, text: 'different' }]));
  assert.throws(() => mergeConfirmedMessages([exact], [{ ...exact, id: 'another' }]));
});

test('F-04 summary-before-page and page-before-summary both retain a newer gap', () => {
  const message = sequence => ({ id: 'm' + sequence, sequence, role: 'user', text: String(sequence) });
  const page = { messages: Array.from({ length: 50 }, (_, index) => message(index + 51)), before: 51 };
  for (const summaryFirst of [true, false]) {
    const history = createConversationHistory();
    if (summaryFirst) history.observe(message(102));
    history.page(page);
    if (!summaryFirst) history.observe(message(102));
    assert.equal(history.gap(), true);
    assert.equal(history.preview.sequence, 102);
    assert.deepEqual(history.coverage, [[51, 100]]);
    history.acknowledge(message(102));
    assert.equal(history.gap(), true);
    history.page({ messages: Array.from({ length: 50 }, (_, index) => message(index + 53)), before: 53 });
    assert.equal(history.gap(), false);
    assert.equal(history.cursor, 51);
    assert.deepEqual(history.coverage, [[51, 102]]);
  }
});

test('F-07 retains a journal when the contact acknowledgment disagrees with the intent', async () => {
  const store = memoryRecovery();
  const client = await coordinate(store, createTransport(async path => path.endsWith('/session') ? json({ token: 'test' })
    : json({ contact: { id: 'one', name: 'wrong', revision: 1 } })));
  await assert.rejects(client.edit('one', { name: 'intended', expectedRevision: 0 }), { code: 'invalid_response' });
  assert.equal(client.recoverable('edit:one').length, 1);
});

test('second review F-07 an acknowledgment must match the requested preference values', async () => {
  const backend = createTransport(async path => path.endsWith('/session') ? json({ token: 'test' })
    : json({ preferences: { interfaceScale: '100' } }));
  await assert.rejects(backend.putPreferences({ interfaceScale: '100' }, { interfaceScale: '120' }),
    { code: 'invalid_response' });
});

test('second review F-06 rejection does not block unrelated settings', async () => {
  const store = memory();
  const backend = {
    preferences: async () => ({ preferences: {} }),
    putPreferences: async (_expected, values) => {
      if (values.about) throw Object.assign(Error('rejected'), { code: 'invalid_input' });
      return { preferences: values };
    },
  };
  const sync = createPreferenceSync(await coordinate(memoryRecovery(), backend), () => {});
  assert.equal(await sync.submit({ about: 'x'.repeat(2001) }, {}), false);
  assert.equal(await sync.submit({ theme: 'dark' }, {}), true);
});
function memory() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
    get length() { return entries.size; },
    key: index => [...entries.keys()][index],
  };
}

test('F-07 rejects invalid and asynchronously unconfirmed publication', () => {
  const data = Object.freeze({ profile: { about: '' }, contacts: [] });
  const model = createState({ load: () => ({ data }), write: async () => false });
  assert.ok(Object.isFrozen(data.profile));
  assert.equal(model.replace({ invalid: true }), false);
  assert.equal(model.commit({ ...data, profile: { about: 'unconfirmed' } }), false);
  assert.equal(model.data, data);
});

test('F-09 requires explicit compatibility or healthy persistent readiness', async () => {
  const health = storage => json({ status: 'ok', storage });
  await assert.rejects(storageMode(async () => health('unknown')));
  await assert.rejects(storageMode(async () => { throw Error('offline'); }));
  await assert.rejects(storageMode(async path => path.endsWith('health') ? health('configured') : json({}, 503)));
  await assert.rejects(storageMode(async () => health('unavailable')));
  assert.equal(await storageMode(async () => json({ status: 'ok', storage: 'unavailable', syntheticCompatibility: true })), 'browser');
  assert.equal(await storageMode(async path => path.endsWith('health') ? health('configured')
    : json({ status: 'ready', storage: 'available' })), 'postgres');
});

test('F-03 explicit recovery preserves the original body and stops after resolution', async () => {
  const journal = memoryRecovery();
  const requests = [];
  const fetcher = async (path, options) => {
    if (path.endsWith('/session')) return json({ token: 'test' });
    requests.push([path, options.method, options.body]);
    if (requests.length === 1) throw Error('response lost');
    return json({ message: { id: 'm', sequence: 1, role: 'user', text: 'original' } });
  };
  const client = () => coordinate(journal, createTransport(fetcher));
  await assert.rejects((await client()).send('one', 'original'));
  const second = await client();
  const captured = second.pending('send:one');
  await second.retry(captured);
  assert.equal((await (await client()).retry(captured)).message.id, 'm');
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(requests.length, 2);
});

test('F-07 rejects duplicate or out-of-range conversation records and inconsistent cursors', async () => {
  const message = { id: 'm', sequence: 1, text: '', role: 'user' };
  const response = { contact: { id: 'one', name: 'test', revision: 0 }, draft: '', before: null, messages: [message] };
  const backend = createTransport(async () => json(response));
  await backend.page('one');
  await assert.rejects(backend.page('one', 1), { code: 'invalid_response' });
  response.messages.push(message);
  await assert.rejects(backend.page('one'), { code: 'invalid_response' });
  response.messages.pop();
  response.before = 1;
  await assert.rejects(backend.page('one'), { code: 'invalid_response' });
});

for (const otherText of ['original', 'different']) {
  test('F-03 independent overlapping sends retain both intentions: ' + otherText, async () => {
    const store = memoryRecovery();
    const arrived = deferred();
    const response = deferred();
    const requests = [];
    const fetcher = async (path, options) => {
      if (path.endsWith('/session')) return json({ token: 'test' });
      const input = JSON.parse(options.body);
      requests.push(input);
      const sequence = requests.length;
      if (sequence === 1) { arrived.resolve(); await response.promise; }
      return json({ message: { id: 'm' + sequence, sequence, role: 'user', text: input.text } });
    };
    const first = (await coordinate(store, createTransport(fetcher))).send('one', 'original');
    await arrived.promise;
    const second = (await coordinate(store, createTransport(fetcher))).send('one', otherText);
    response.resolve();
    await Promise.all([first, second]);
    assert.deepEqual(requests.map(input => input.text), ['original', otherText]);
    assert.notEqual(requests[0].operationId, requests[1].operationId);
  });
}

test('F-01/F-05 retain competing drafts and acknowledge only the submitted version', async () => {
  const store = memoryRecovery();
  const initialHash = Buffer.from(await crypto.subtle.digest('SHA-256', new Uint8Array())).toString('hex');
  let server = '';
  const backend = await coordinate(store, draftTransport(input => {
    if (server && input.expected === initialHash) throw Object.assign(Error('conflict'), { code: 'draft_conflict' });
    server = input.text;
    return { text: server };
  }));
  const a = await createPersistentDrafts(store, backend, 'a', direct);
  const b = await createPersistentDrafts(store, backend, 'b', direct);
  a.load('one', '');
  b.load('one', '');
  await a.set('one', 'Alice');
  await b.set('one', 'Bob');
  await a.flush('one');
  await assert.rejects(b.flush('one'), { code: 'draft_conflict' });
  const restarted = await createPersistentDrafts(store, backend, 'b', direct);
  restarted.load('one', server);
  assert.equal(restarted.status('one'), 'conflicted');
  assert.equal(restarted.value('one'), 'Bob');
  assert.equal(server, 'Alice');
  await restarted.rebase('one', server);
  await restarted.flush('one');
  assert.equal(server, 'Bob');
});

test('F-06 serializes reversals and retains unresolved PUT across a new controller', async () => {
  const store = memoryRecovery();
  const lock = serialLock();
  const first = deferred();
  const entered = deferred();
  const calls = [];
  let server = { interfaceScale: '100' };
  let lose = false;
  const backend = {
    preferences: async () => ({ preferences: server }),
    async putPreferences(expected, values) {
      calls.push([expected, values]);
      if (calls.length === 1) { entered.resolve(); await first.promise; }
      assert.equal(expected.interfaceScale, server.interfaceScale);
      if (lose) {
        server = { interfaceScale: '130' };
        throw Error('lost PUT and intervening write');
      }
      server = { ...server, ...values };
      return { preferences: server };
    },
  };
  const sync = async () => createPreferenceSync(await coordinate(store, backend, lock), () => {});
  const original = await sync();
  const a = original.submit({ interfaceScale: '110' }, server);
  await entered.promise;
  const b = original.submit({ interfaceScale: '100' }, server);
  first.resolve();
  assert.deepEqual(await Promise.all([a, b]), [true, true]);
  assert.equal(server.interfaceScale, '100');
  lose = true;
  assert.equal(await original.submit({ interfaceScale: '120' }, server), false);
  const restarted = await sync();
  assert.equal((await restarted.refresh()).unresolved, true);
  lose = false;
  await restarted.resolve(restarted.capture(), true);
  assert.equal(server.interfaceScale, '120');
});
