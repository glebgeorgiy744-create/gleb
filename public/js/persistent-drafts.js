import { draftKey } from './recovery-store.js';

async function digest(text) {
  const view = new DataView(new ArrayBuffer(text.length * 2));
  for (let i = 0; i < text.length; i++) view.setUint16(i * 2, text.charCodeAt(i), true);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', view.buffer)),
    byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function createPersistentDrafts(store, backend, owner, lock = (key, action) => navigator.locks.request(key, action)) {
  const confirmed = new Map();
  const generations = new Map();
  const tentative = new Map();
  const flushing = new Map();
  const projectionUnconfirmed = new Set();
  function unconfirmed(contact) {
    projectionUnconfirmed.add(contact);
    return Object.assign(Error('Draft projection unconfirmed'), { code: 'draft_unconfirmed' });
  }
  let entries = new Map();
  const key = contact => draftKey(owner, contact);
  const version = contact => generations.get(contact) ?? 0;
  const read = contact => tentative.get(contact) ?? entries.get(key(contact));
  const preserved = contact => backend.preservedDraftText(contact, confirmed.get(contact));
  function value(contact) {
    const entry = read(contact);
    if (entry && !entry.consumed && (!entry.synced || entry.text === confirmed.get(contact))) return entry.text;
    if (confirmed.has(contact)) return preserved(contact) ? '' : confirmed.get(contact);
    return entry?.consumed ? '' : entry?.text ?? '';
  }
  async function reload() {
    const records = await store.transaction(['drafts'], 'readonly', tx => tx.all('drafts'));
    entries = new Map(records.filter(entry => !entry.migrationKey)
      .map(entry => [draftKey(entry.owner, entry.contact), entry]));
  }
  await reload();
  backend.subscribe(reload);
  function set(contact, text) {
    const previous = read(contact);
    const unsynced = previous && !previous.consumed && !previous.synced;
    const entry = { owner, contact, text, stamp: crypto.randomUUID(),
      base: (unsynced ? previous.base : confirmed.get(contact) ?? previous?.base) ?? '',
      conflict: !!unsynced && !!previous.conflict };
    return persist(contact, entry, unsynced ? previous.stamp : undefined);
  }
  function persist(contact, entry, predecessor) {
    tentative.set(contact, entry);
    return store.transaction(['drafts'], 'readwrite', async tx => {
      const current = await tx.get('drafts', key(contact));
      if (current?.migrationKey) throw Error('Draft recovery is quarantined');
      const stored = current && predecessor === current.stamp && !current.consumed
        ? { ...entry, base: current.base, conflict: !!current.conflict } : entry;
      await tx.put('drafts', key(contact), stored);
      return stored;
    }).then(stored => {
      entries.set(key(contact), stored);
      if (tentative.get(contact) === entry) tentative.delete(contact);
      backend.invalidate();
      return true;
    }, () => {
      if (tentative.get(contact) === entry) tentative.set(contact, { ...entry, failed: true });
      return false;
    });
  }
  function load(contact, text, observed = version(contact)) {
    if (observed === version(contact)) {
      confirmed.set(contact, text);
      generations.set(contact, observed + 1);
      projectionUnconfirmed.delete(contact);
    }
  }
  async function rebase(contact, text) {
    const entry = await store.transaction(['drafts'], 'readwrite', async tx => {
      const current = await tx.get('drafts', key(contact));
      if (current && !current.consumed && !current.migrationKey) {
        const next = { ...current, base: text, conflict: false, failed: false };
        await tx.put('drafts', key(contact), next);
        return next;
      }
    });
    if (entry) entries.set(key(contact), entry);
    load(contact, text);
  }
  async function reconcile(contact, receipts) {
    if (!receipts.length) return;
    const observed = version(contact);
    try {
      load(contact, (await backend.page(contact)).draft, observed);
    } catch {
      if (observed === version(contact)) throw unconfirmed(contact);
    }
    for (const { id, receipt } of receipts) await backend.applied(id, receipt);
  }
  async function flush(contact) {
    const tentativeEntry = tentative.get(contact);
    if (tentativeEntry?.failed) {
      const { failed, ...entry } = tentativeEntry;
      if (!await persist(contact, entry)) throw Error('Draft persistence failed');
    }
    if (!confirmed.has(contact) || tentative.has(contact)) return;
    if (flushing.has(contact)) return flushing.get(contact);
    const job = lock('gleb-draft-contact:' + contact, async () => {
      await backend.reload();
      await reload();
      const scope = 'draft:' + contact + ':' + owner;
      await reconcile(contact, backend.unapplied(scope));
      for (;;) {
        const entry = read(contact);
        const saved = backend.pending(scope);
        if (!saved && (!entry || entry.consumed || entry.synced || tentative.has(contact))) return;
        if (!saved && entry.conflict) throw Object.assign(Error('Draft conflict'), { code: 'draft_conflict' });
        const stamp = saved?.context?.stamp ?? entry?.stamp;
        const observed = version(contact);
        let result;
        try {
          result = saved ? await backend.retry(saved)
            : await backend.draft(contact, { text: entry.text, expected: await digest(entry.base) }, owner, stamp);
        } catch (error) {
          if (error.code === 'draft_ineligible') { await reload(); continue; }
          await store.transaction(['drafts'], 'readwrite', async tx => {
            const current = await tx.get('drafts', key(contact));
            if (!current?.consumed && current?.stamp === stamp) await tx.put('drafts', key(contact),
              { ...current, failed: true, conflict: error.code === 'draft_conflict' });
          });
          await reload();
          throw error;
        }
        await reload().catch(() => { throw unconfirmed(contact); });
        if (saved || observed !== version(contact)) {
          await reconcile(contact, [{ id: saved?.id, receipt: result }]);
        } else {
          if (!read(contact)?.consumed) load(contact, result.text, observed);
          await backend.applied(undefined, result);
        }
      }
    }).finally(() => flushing.delete(contact));
    flushing.set(contact, job);
    return job;
  }
  return { owner, set, load, rebase, value, flush, reload, version, preserved,
    stamp: contact => {
      const entry = read(contact);
      return entry && !entry.consumed && entry.text === value(contact) ? entry.stamp : undefined;
    },
    recoverable: contact => [...entries.values()].filter(entry => entry.contact === contact && entry.owner !== owner &&
      !entry.synced && !entry.consumed),
    status: contact => {
      const entry = read(contact);
      return flushing.has(contact) ? 'synchronizing' : projectionUnconfirmed.has(contact) ? 'projection_unconfirmed'
        : entry?.conflict ? 'conflicted' : entry?.failed ? 'failed'
        : entry && !entry.synced && !entry.consumed ? 'local' : 'confirmed';
    },
  };
}
