const stores = ['mutations', 'drafts', 'metadata'];
const request = operation => new Promise((resolve, reject) => {
  operation.onsuccess = () => resolve(operation.result);
  operation.onerror = () => reject(operation.error);
});

export async function openRecoveryStore(factory = indexedDB, name = 'gleb-recovery-v1') {
  const opening = factory.open(name, 1);
  opening.onupgradeneeded = () => {
    for (const store of stores) if (!opening.result.objectStoreNames.contains(store)) opening.result.createObjectStore(store);
  };
  const database = await new Promise((resolve, reject) => {
    let blocked = false;
    opening.onerror = () => reject(opening.error);
    opening.onblocked = () => { blocked = true; reject(Error('Close other Gleb tabs and retry.')); };
    opening.onsuccess = () => blocked ? opening.result.close() : resolve(opening.result);
  });
  database.onversionchange = () => database.close();
  async function transaction(names, mode, action) {
    let tx;
    if (mode === 'readwrite') {
      try { tx = database.transaction(names, mode, { durability: 'strict' }); }
      catch (error) {
        if (!(error instanceof TypeError)) throw error;
        tx = database.transaction(names, mode);
      }
    } else tx = database.transaction(names, mode);
    const completed = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error ?? Error('Recovery transaction aborted'));
    });
    void completed.catch(() => {});
    const store = name => tx.objectStore(name);
    try {
      const result = await action({
        get: (name, key) => request(store(name).get(key)),
        all: name => request(store(name).getAll()),
        put: (name, key, value) => request(store(name).put(value, key)),
        remove: (name, key) => request(store(name).delete(key)),
        abort: () => tx.abort(),
      });
      await completed;
      return result;
    } catch (error) {
      try { tx.abort(); } catch { /* Already inactive. */ }
      await completed.catch(() => {});
      throw error;
    }
  }
  return { transaction, close: () => database.close() };
}

export const draftKey = (owner, contact) => owner + ':' + contact;
export const quarantinedDraftKey = (owner, contact, stamp) => 'quarantine:' + draftKey(owner, contact) + ':' + stamp;
const draftSourcePrefix = 'gleb006-draft-v2:';
function recordedDraftStamp(plan) {
  if (plan.draftStamp) return plan.draftStamp;
  try { return JSON.parse(plan.raw)?.stamp; } catch { return undefined; }
}
const identifier = /^[A-Za-z0-9_-]{1,64}$/;
const ownedId = value => typeof value === 'string' && identifier.test(value);
const marker = 'legacy-import-v1';
const staged = (key, name, entry) => ({ ...entry, migrationKey: key,
  ...(name === 'mutations' ? { state: 'migration_pending' } : {}) });
const matches = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);
const mutationKey = 'gleb006-operation:';
const preferenceKey = 'gleb006-preferences-pending:';
const sourceOwnsMutation = (key, entry) =>
  (key === mutationKey + entry.id && entry.operationId === entry.id) ||
  (entry.scope === 'preference' && key === preferenceKey + entry.group && entry.id === entry.group + ':' + entry.field);
const incompletePredecessor = migration => migration.version === 2 &&
  migration.imported.some(plan => ['staged', 'verified'].includes(plan.phase));
const blockedPlan = (migration, plan) => plan.phase !== 'activated' || migration.lostQuiescence ||
  migration.unresolved.includes(plan.key) || incompletePredecessor(migration);

export async function migrationBlocksMutation(tx, entry) {
  const migration = await tx.get('metadata', marker);
  if (!migration || (!migration.imported.length && !migration.unresolved.length)) return false;
  const blocked = record => record.migrationKey || record.state === 'quarantined' ||
    migration.unresolved.some(key => sourceOwnsMutation(key, record)) ||
    migration.imported.some(plan => blockedPlan(migration, plan) &&
      (plan.targets?.some(([name, id]) => name === 'mutations' && id === record.id) || sourceOwnsMutation(plan.key, record)));
  if (blocked(entry)) return true;
  if (entry.scope !== 'preference') return false;
  const records = (await tx.all('mutations')).filter(record => record.scope === 'preference' && record.field === entry.field);
  const seen = new Set();
  const pending = [entry];
  while (pending.length) {
    const record = pending.pop();
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    if (blocked(record)) return true;
    pending.push(...records.filter(prior =>
      prior.id === record.dependency || prior.id === record.derivedFrom || prior.replacedBy === record.id));
  }
  return false;
}

export async function exportUnresolvedRecovery(store, local, keys) {
  return store.transaction(['metadata', 'drafts'], 'readonly', async tx => {
    const record = await tx.get('metadata', marker);
    return Promise.all(keys.map(async key => {
      const plan = record?.imported.find(plan => plan.key === key);
      return { key, raw: local.getItem(key), stagedOriginal: plan?.raw,
        ...(plan?.reappearedSource !== undefined ? { reappearedSource: plan.reappearedSource } : {}),
        ...(plan?.heldDraftKey ? { containedDraft: await tx.get('drafts', plan.heldDraftKey) } : {}) };
    }));
  });
}

// A draft key is only a locator. The operation target and the actual stored
// owner, contact, version and content must agree before it can consume input.
export function draftContextMatches(entry, draft) {
  const { owner, contact, stamp, draftText } = entry.context ?? {};
  if (![owner, contact, stamp].every(ownedId)) return false;
  if (Object.keys(entry.context).some(key => !['owner', 'contact', 'stamp', 'draftText'].includes(key)) ||
    (draftText !== undefined && typeof draftText !== 'string')) return false;
  const base = '/api/v1/contacts/' + contact;
  const send = entry.scope === 'send:' + contact && entry.method === 'POST' && entry.path === base + '/messages';
  const writeDraft = entry.scope === 'draft:' + contact + ':' + owner && entry.method === 'PATCH' && entry.path === base + '/draft';
  if (!send && !writeDraft) return false;
  if (draft === undefined) return true;
  if (!draft || draft.owner !== owner || draft.contact !== contact || draft.stamp !== stamp || typeof draft.text !== 'string') return false;
  try {
    const text = JSON.parse(entry.encoded).text;
    return typeof text === 'string' && (send
      ? text === draft.text.trim() && (draftText === undefined || draftText === draft.text)
      : text === draft.text);
  } catch { return false; }
}

export async function importRecovery(store, local, lock, isQuiescent = async () => true) {
  return lock('gleb-recovery-import', async () => {
    const mutations = mutationKey;
    const preferences = preferenceKey;
    const drafts = draftSourcePrefix;
    const source = Array.from({ length: local.length }, (_, i) => local.key(i))
      .filter(key => key?.startsWith(mutations) || key?.startsWith(preferences) || key?.startsWith(drafts));
    const previous = await store.transaction(['metadata'], 'readonly', tx => tx.get('metadata', marker));
    if (!previous && source.length && !await isQuiescent()) throw Error('Close older Gleb tabs before migrating recovery data.');
    const reopenedWithLegacyWriter = previous && source.length && !await isQuiescent();
    const imported = await store.transaction(stores, 'readwrite', async tx => {
      const previous = await tx.get('metadata', marker);
      if (previous) {
        if ([2, 3].includes(previous.version)) {
          if (reopenedWithLegacyWriter) previous.lostQuiescence = true;
          for (const key of source) {
            if (previous.imported.some(plan => plan.key === key)) continue;
            previous.imported.push({ key, raw: local.getItem(key), phase: 'quarantined', reason: 'unverified-source' });
            previous.unresolved.push(key);
          }
          const ambiguous = previous.imported.filter(plan =>
            (plan.phase === 'activated' && (blockedPlan(previous, plan) || local.getItem(plan.key) !== null)) ||
            (plan.phase === 'quarantined' && plan.key.startsWith(drafts) && (recordedDraftStamp(plan) ||
              (!plan.draftScopeContained && ['source-reappeared', 'active-legacy-writer', 'unverified-predecessor'].includes(plan.reason)))));
          if (ambiguous.length) {
            const entries = await tx.all('mutations');
            for (const plan of ambiguous) {
              if (plan.key.startsWith(drafts)) {
                const [contact, owner, extra] = plan.key.slice(drafts.length).split(':');
                if (extra === undefined && [contact, owner].every(ownedId)) {
                  const key = draftKey(owner, contact);
                  const current = await tx.get('drafts', key);
                  const stamp = recordedDraftStamp(plan);
                  if (ownedId(stamp)) {
                    const quarantine = quarantinedDraftKey(owner, contact, stamp);
                    if (current?.owner === owner && current.contact === contact && current.stamp === stamp) {
                      await tx.put('drafts', quarantine, { ...current, migrationKey: plan.key });
                      await tx.remove('drafts', key);
                      plan.raw ??= JSON.stringify(current);
                    } else if (!await tx.get('drafts', quarantine)) {
                      await tx.put('drafts', quarantine, { owner, contact, stamp, migrationKey: plan.key });
                    }
                    for (const entry of entries) {
                      const context = entry.context;
                      if (context?.owner === owner && context.contact === contact && context.stamp === stamp &&
                        ['queued', 'dispatching', 'uncertain', 'conflicted'].includes(entry.state)) {
                        await tx.put('mutations', entry.id, { ...entry, migrationKey: plan.key, state: 'quarantined' });
                      }
                    }
                    plan.draftStamp = stamp;
                  } else {
                    // This is a hold on existing input in the affected slot,
                    // not evidence that it is the missing imported version.
                    if (current?.owner === owner && current.contact === contact && ownedId(current.stamp)) {
                      plan.heldDraftKey = quarantinedDraftKey(owner, contact, current.stamp);
                      await tx.put('drafts', plan.heldDraftKey, { ...current, migrationKey: plan.key });
                      await tx.remove('drafts', key);
                    }
                    for (const entry of entries) {
                      if (entry.context?.owner === owner && entry.context.contact === contact &&
                        ['queued', 'dispatching', 'uncertain', 'conflicted'].includes(entry.state)) {
                        await tx.put('mutations', entry.id, { ...entry, migrationKey: plan.key, state: 'quarantined' });
                      }
                    }
                    plan.draftScopeContained = true;
                  }
                }
              }
              for (const entry of entries.filter(entry => sourceOwnsMutation(plan.key, entry))) {
                if (['queued', 'dispatching', 'uncertain', 'conflicted'].includes(entry.state)) {
                  await tx.put('mutations', entry.id, { ...entry, migrationKey: plan.key, state: 'quarantined' });
                }
              }
              if (plan.phase === 'quarantined') continue;
              const survivingSource = local.getItem(plan.key);
              if (survivingSource !== null) plan.reappearedSource = survivingSource;
              plan.phase = 'quarantined';
              plan.reason = previous.lostQuiescence ? 'active-legacy-writer'
                : survivingSource !== null ? 'source-reappeared' : 'unverified-predecessor';
              previous.unresolved.push(plan.key);
            }
          }
          previous.version = 3;
          await tx.put('metadata', marker, previous);
          return previous;
        }
        // The predecessor could publish destinations before proving retirement.
        // A surviving source is evidence of ambiguity, not permission to replay.
        const unresolved = [...new Set([...previous.unresolved, ...source, ...previous.imported.map(plan => plan.key)])];
        const imported = previous.imported.map(plan => ({ ...plan, phase: 'quarantined' }));
        const entries = await tx.all('mutations');
        for (const key of unresolved) {
          const raw = local.getItem(key);
          if (!imported.some(plan => plan.key === key)) imported.push({ key, raw, phase: 'quarantined' });
          for (const plan of previous.imported.filter(plan => plan.key === key)) {
            for (const [name, id, expected] of plan.targets) {
              if (name !== 'drafts') continue;
              const entry = await tx.get(name, id);
              if (entry && matches(entry, expected)) await tx.put(name, id, staged(key, name, entry));
            }
          }
          for (const entry of entries) {
            // The old marker may have dropped the expected destination and the
            // surviving source may already differ. A key collision is ambiguous
            // too, so require review before that identity can be dispatched.
            const oldTarget = previous.imported.some(plan => plan.key === key &&
              plan.targets.some(([name, id, expected]) => name === 'mutations' && id === entry.id && matches(entry, expected)));
            if ((oldTarget || sourceOwnsMutation(key, entry)) && ['queued', 'dispatching', 'uncertain', 'conflicted'].includes(entry.state)) {
              await tx.put('mutations', entry.id, { ...entry, migrationKey: key, state: 'quarantined' });
            }
          }
        }
        const upgraded = { version: 3, imported, unresolved };
        await tx.put('metadata', marker, upgraded);
        return upgraded;
      }
      const imported = [];
      const unresolved = [];
      let order = (await tx.get('metadata', 'order')) ?? 0;
      // Preference dependencies from the previous coordinator are ordered by its original queue keys.
      const records = source.map(key => {
        const raw = local.getItem(key);
        try { return { key, raw, value: JSON.parse(raw) }; } catch { return { key, raw }; }
      }).sort((a, b) => Number(b.key.startsWith(drafts)) - Number(a.key.startsWith(drafts)) ||
        (a.value?.created ?? 0) - (b.value?.created ?? 0) ||
        (a.value?.order ?? 0) - (b.value?.order ?? 0));
      const prior = new Map();
      for (const { key, raw, value } of records) {
        let target;
        const ownership = [];
        if (key.startsWith(mutations) && validOldMutation(value, key.slice(mutations.length))) {
          let context = value.context;
          if (value.scope.startsWith('draft:') && typeof context === 'string') {
            const [, contact, owner] = value.scope.split(':');
            context = { contact, owner, stamp: context };
          } else if (value.scope.startsWith('send:') && typeof context?.draftStamp === 'string') {
            const contact = value.scope.slice(5);
            const known = records.filter(record => record.key.startsWith(drafts + contact + ':') &&
              record.value?.stamp === context.draftStamp && record.value?.text === context.draftText);
            if (known.length === 1) context = { contact, owner: known[0].key.slice((drafts + contact + ':').length),
              stamp: context.draftStamp, draftText: context.draftText };
          }
          const entry = { ...value, context, id: value.operationId, state: 'uncertain', order: ++order };
          if (value.scope.startsWith('draft:') || (context !== undefined && !value.scope.startsWith('create'))) {
            const origin = records.find(record => record.key === drafts + context?.contact + ':' + context?.owner);
            const owned = importedDraft(origin?.key.slice(drafts.length), origin?.value);
            if (!owned || owned.consumed || !draftContextMatches(entry, owned)) { unresolved.push(key); continue; }
            const ownedKey = draftKey(owned.owner, owned.contact);
            if (await tx.get('drafts', ownedKey) && !imported.some(item => item.key === origin.key)) {
              unresolved.push(key);
              continue;
            }
            ownership.push(['drafts', ownedKey, owned]);
          }
          target = ['mutations', value.operationId, entry];
        } else if (key.startsWith(drafts)) {
          const draft = importedDraft(key.slice(drafts.length), value);
          if (draft) target = ['drafts', draftKey(draft.owner, draft.contact), draft];
        } else if (key.startsWith(preferences) && value?.id === key.slice(preferences.length)
          && ['queued', 'uncertain', 'conflicted'].includes(value.phase) && validFields(value)) {
          const fields = Object.entries(value.values);
          if ((await Promise.all(fields.map(([field]) => tx.get('mutations', value.id + ':' + field)))).some(Boolean)) {
            unresolved.push(key);
            continue;
          }
          const targets = [];
          for (const [field, next] of fields) {
            const id = value.id + ':' + field;
            const predecessor = prior.get(field);
            const entry = { id, scope: 'preference', field, group: value.id,
              expected: value.expected[field], value: next, order: ++order, state: value.phase,
              dependency: predecessor?.value === value.expected[field] ? predecessor.id : undefined };
            await tx.put('mutations', id, staged(key, 'mutations', entry));
            prior.set(field, entry);
            targets.push(['mutations', id, entry]);
          }
          imported.push({ key, raw, targets, phase: 'staged' });
          continue;
        }
        if (!target) { unresolved.push(key); continue; }
        if (await tx.get(target[0], target[1])) { unresolved.push(key); continue; }
        await tx.put(target[0], target[1], staged(key, target[0], target[2]));
        imported.push({ key, raw, targets: [target], ownership, phase: 'staged' });
      }
      await tx.put('metadata', 'order', order);
      for (const key of unresolved) imported.push({ key, raw: records.find(record => record.key === key)?.raw, phase: 'quarantined' });
      const result = { version: 3, imported, unresolved };
      await tx.put('metadata', marker, result);
      return result;
    });
    const pending = imported.imported.filter(plan => ['staged', 'verified'].includes(plan.phase));
    const ownerPlans = new Map(pending.filter(plan => plan.targets[0][0] === 'drafts')
      .map(plan => [plan.targets[0][1], plan]));
    async function checkQuiescence() {
      if (!imported.lostQuiescence && !await isQuiescent()) imported.lostQuiescence = true;
    }
    async function matchesTargets(tx, plan) {
      const results = await Promise.all(plan.targets.map(async ([name, id, expected]) =>
        matches(await tx.get(name, id), staged(plan.key, name, expected))));
      return results.every(Boolean);
    }
    async function quarantine(tx, plan, reason) {
      for (const [name, id] of plan.targets) {
        const entry = await tx.get(name, id);
        if (name === 'mutations' && entry?.migrationKey === plan.key) {
          await tx.put(name, id, { ...entry, state: 'quarantined' });
        }
      }
      plan.phase = 'quarantined';
      plan.reason = reason;
      imported.unresolved.push(plan.key);
    }
    for (const plan of pending) {
      await checkQuiescence();
      const { key, raw } = plan;
      const verified = await store.transaction(stores, 'readwrite', async tx => {
        const targetsMatch = await matchesTargets(tx, plan);
        const ownersMatch = await Promise.all((plan.ownership ?? []).map(async ([name, id, expected]) => {
          const owner = ownerPlans.get(id);
          const actual = await tx.get(name, id);
          return owner ? owner.phase === 'verified' && matches(actual, staged(owner.key, name, expected))
            : matches(actual, expected);
        }));
        const original = local.getItem(key);
        const sourceMatches = original === raw || (plan.phase === 'verified' && original === null);
        if (imported.lostQuiescence || !sourceMatches || !targetsMatch || !ownersMatch.every(Boolean)) {
          await quarantine(tx, plan, imported.lostQuiescence ? 'active-legacy-writer'
            : !sourceMatches ? 'source-changed' : 'destination-changed');
        } else plan.phase = 'verified';
        await tx.put('metadata', marker, imported);
        return plan.phase === 'verified';
      });
      if (verified && local.getItem(key) === raw) local.removeItem(key);
    }
    if (pending.length) {
      await checkQuiescence();
      // Retire each source only after its witness commits. Publish the entire
      // verified subset together, after checking every remaining destination.
      await store.transaction(stores, 'readwrite', async tx => {
        const candidates = pending.filter(plan => plan.phase === 'verified');
        const destinations = new Map(await Promise.all(candidates.map(async plan => [plan, await matchesTargets(tx, plan)])));
        const activeOwners = new Set(candidates.filter(plan => destinations.get(plan) && local.getItem(plan.key) === null));
        const owners = new Map(await Promise.all(candidates.map(async plan => [plan,
          (await Promise.all((plan.ownership ?? []).map(async ([name, id, expected]) => {
            const owner = ownerPlans.get(id);
            const actual = await tx.get(name, id);
            return owner ? activeOwners.has(owner) && matches(actual, staged(owner.key, name, expected))
              : matches(actual, expected);
          }))).every(Boolean)])));
        const sources = new Set(candidates.filter(plan => local.getItem(plan.key) === null));
        for (const plan of candidates) {
          const ownedSources = (plan.ownership ?? []).every(([, id]) =>
            !ownerPlans.has(id) || sources.has(ownerPlans.get(id)));
          if (imported.lostQuiescence || !sources.has(plan) || !destinations.get(plan) || !owners.get(plan) || !ownedSources) {
            await quarantine(tx, plan, imported.lostQuiescence ? 'active-legacy-writer'
              : !sources.has(plan) ? 'source-changed' : 'destination-changed');
          } else {
            for (const target of plan.targets) {
              await tx.put(...target);
              if (target[0] === 'drafts') plan.draftStamp = target[2].stamp;
            }
            Object.assign(plan, { phase: 'activated', targets: undefined, ownership: undefined });
          }
        }
        await tx.put('metadata', marker, imported);
      });
    }
    return [...new Set([...imported.unresolved, ...source.filter(key => local.getItem(key) !== null)])];
  });
}

function importedDraft(suffix, value) {
  const [contact, owner, extra] = suffix?.split(':') ?? [];
  if (extra !== undefined || ![contact, owner, value?.stamp].every(ownedId) ||
    typeof value?.text !== 'string' || typeof value.base !== 'string' ||
    (value.owner !== undefined && value.owner !== owner) || (value.contact !== undefined && value.contact !== contact)) return;
  if (Object.keys(value).some(key => !['owner', 'contact', 'stamp', 'text', 'base', 'failed', 'conflict', 'synced', 'consumed'].includes(key)) ||
    ['failed','conflict','synced','consumed'].some(key => value[key] !== undefined && typeof value[key] !== 'boolean') ||
    (value.consumed && value.text !== '')) return;
  return { ...value, contact, owner };
}

function validFields(value) {
  const fields = Object.keys(value.values ?? {});
  return fields.length > 0 && fields.length === Object.keys(value.expected ?? {}).length &&
    fields.every(field => ['about','english','theme','notificationSound','interfaceScale'].includes(field) &&
      typeof value.values[field] === 'string' && typeof value.expected[field] === 'string');
}

function validOldMutation(value, id) {
  if (!value || id !== value.operationId || !ownedId(id) ||
    Object.keys(value).some(key => !['scope','method','path','encoded','operationId','context','body'].includes(key))) return false;
  const match = /^\/api\/v1\/contacts\/([A-Za-z0-9_-]{1,64})(\/(?:messages|draft))?$/.exec(value.path);
  if (!match) return false;
  const [, contact, suffix] = match;
  if (suffix === '/messages' ? value.method !== 'POST' || value.scope !== 'send:' + contact
    : suffix === '/draft' ? value.method !== 'PATCH' || !value.scope?.startsWith('draft:' + contact + ':')
      : !(value.method === 'POST' && value.scope === 'create' || value.method === 'PATCH' && value.scope === 'edit:' + contact)) return false;
  try {
    const input = JSON.parse(value.encoded);
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
      typeof value.body !== 'string' || value.body !== JSON.stringify({ ...input, operationId: id })) return false;
    if (suffix === '/messages') return Object.keys(input).length === 1 && typeof input.text === 'string' &&
      !!input.text && input.text.length <= 4000;
    if (suffix === '/draft') return Object.keys(input).length === 2 && typeof input.text === 'string' &&
      input.text.length <= 4000 && typeof input.expected === 'string' && /^[a-f0-9]{64}$/.test(input.expected);
    if (value.scope === 'create' && value.context !== undefined &&
      (!ownedId(value.context?.editor) || Object.keys(value.context).length !== 1)) return false;
    if (value.scope !== 'create' && value.context !== undefined) return false;
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 120 ||
      !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0 ||
      value.scope === 'create' && input.expectedRevision !== 0 ||
      Object.keys(input).some(key => !['name', 'expectedRevision', 'details'].includes(key))) return false;
    const details = input.details;
    return details === undefined || details && Object.keys(details).length === 6 &&
      typeof details.useProfile === 'boolean' && ['ru','en','learn'].includes(details.mode) &&
      ['source','character','history','localAbout'].every(field => typeof details[field] === 'string' && details[field].length <= 4000);
  } catch { return false; }
}
